import { fieldServiceDb, STORAGE_BUCKET_NAME } from '../lib/supabaseClient';
import {
  SEED_NOTIFICATION_LOGS,
  SEED_TECHNICIANS,
  SEED_TICKETS,
  SEED_TICKET_STATUSES,
} from '../data/sampleData';
import {
  DatabaseHealth,
  NotificationChannel,
  NotificationLog,
  Technician,
  Ticket,
  TicketStatusItem,
} from '../types/service';
import { calculateDistanceKm } from '../utils/geo';

export interface AppDataBundle {
  statuses: TicketStatusItem[];
  technicians: Technician[];
  tickets: Ticket[];
  logs: NotificationLog[];
  health: DatabaseHealth;
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    (error.message ?? '').toLowerCase().includes('does not exist') ||
    (error.message ?? '').toLowerCase().includes('could not find the table')
  );
}

export async function checkDatabaseConnection(): Promise<DatabaseHealth> {
  const checkedAt = new Date().toISOString();
  try {
    const [statusRes, techRes, ticketRes, bucketRes] = await Promise.all([
      fieldServiceDb.from('ticket_status').select('status_code', { count: 'exact', head: true }),
      fieldServiceDb.from('technicians').select('id', { count: 'exact', head: true }),
      fieldServiceDb.from('tickets').select('id', { count: 'exact', head: true }),
      fieldServiceDb.storage.getBucket(STORAGE_BUCKET_NAME),
    ]);

    const tableErr = statusRes.error || techRes.error || ticketRes.error;
    if (tableErr) {
      if (isMissingTableError(tableErr)) {
        return {
          connected: true,
          tablesReady: false,
          storageReady: false,
          message:
            'เชื่อมต่อ Supabase สำเร็จ แต่ยังไม่ได้สร้างตารางในฐานข้อมูล กรุณารันสคริปต์ SQL ในแท็บ "ฐานข้อมูล & SQL"',
          checkedAt,
        };
      }
      return {
        connected: false,
        tablesReady: false,
        storageReady: false,
        message: `เกิดข้อผิดพลาดในการตรวจสอบตาราง: ${tableErr.message}`,
        checkedAt,
      };
    }

    const storageReady = !bucketRes.error && Boolean(bucketRes.data);
    return {
      connected: true,
      tablesReady: true,
      storageReady,
      message: storageReady
        ? 'เชื่อมต่อ Supabase และ Storage Bucket (repair-attachments) พร้อมใช้งานสมบูรณ์'
        : 'เชื่อมต่อตาราง Supabase สำเร็จ (กำลังใช้ระบบบีบอัดภาพสำรองจนกว่าจะสร้าง Storage Bucket)',
      checkedAt,
    };
  } catch (err) {
    return {
      connected: false,
      tablesReady: false,
      storageReady: false,
      message:
        err instanceof Error
          ? `ไม่สามารถเชื่อมต่อ Supabase: ${err.message}`
          : 'ไม่สามารถเชื่อมต่อ Supabase ได้ในขณะนี้',
      checkedAt,
    };
  }
}

export async function fetchAllData(): Promise<AppDataBundle> {
  const health = await checkDatabaseConnection();

  if (!health.tablesReady) {
    return {
      statuses: SEED_TICKET_STATUSES,
      technicians: SEED_TECHNICIANS,
      tickets: SEED_TICKETS,
      logs: SEED_NOTIFICATION_LOGS,
      health,
    };
  }

  const [statusRes, techRes, ticketRes, logRes] = await Promise.all([
    fieldServiceDb.from('ticket_status').select('*').order('sort_order', { ascending: true }),
    fieldServiceDb.from('technicians').select('*').order('tech_code', { ascending: true }),
    fieldServiceDb.from('tickets').select('*').order('created_at', { ascending: false }),
    fieldServiceDb
      .from('notification_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(40),
  ]);

  const statuses =
    statusRes.data && statusRes.data.length > 0
      ? (statusRes.data as TicketStatusItem[])
      : SEED_TICKET_STATUSES;
  const technicians =
    techRes.data && techRes.data.length > 0
      ? (techRes.data as Technician[])
      : SEED_TECHNICIANS;
  const tickets = (ticketRes.data as Ticket[] | null) ?? [];
  const logs = (logRes.data as NotificationLog[] | null) ?? [];

  return {
    statuses,
    technicians,
    tickets,
    logs,
    health,
  };
}

export async function seedSampleDataToSupabase(): Promise<{
  success: boolean;
  message: string;
}> {
  const health = await checkDatabaseConnection();
  if (!health.tablesReady) {
    return {
      success: false,
      message:
        'ยังไม่พบตารางใน Supabase (ticket_status, technicians, tickets) กรุณาคัดลอกโค้ด SQL ไปรันใน Supabase SQL Editor ก่อน 1 ครั้ง',
    };
  }

  const statusPayload = SEED_TICKET_STATUSES.map(({ id: _id, ...rest }) => rest);
  const { error: statusErr } = await fieldServiceDb
    .from('ticket_status')
    .upsert(statusPayload, { onConflict: 'status_code' });
  if (statusErr) {
    return { success: false, message: `เพิ่มสถานะงานไม่สำเร็จ: ${statusErr.message}` };
  }

  const { error: techErr } = await fieldServiceDb
    .from('technicians')
    .upsert(SEED_TECHNICIANS, { onConflict: 'tech_code' });
  if (techErr) {
    return { success: false, message: `เพิ่มข้อมูลช่างไม่สำเร็จ: ${techErr.message}` };
  }

  const { error: ticketErr } = await fieldServiceDb
    .from('tickets')
    .upsert(SEED_TICKETS, { onConflict: 'ticket_code' });
  if (ticketErr) {
    return { success: false, message: `เพิ่มข้อมูลใบแจ้งซ่อมไม่สำเร็จ: ${ticketErr.message}` };
  }

  const logsWithoutIds = SEED_NOTIFICATION_LOGS.map(({ id: _id, ...rest }) => rest);
  const { data: existingLogs } = await fieldServiceDb
    .from('notification_logs')
    .select('id')
    .limit(1);
  if (!existingLogs || existingLogs.length === 0) {
    await fieldServiceDb.from('notification_logs').insert(logsWithoutIds);
  }

  return {
    success: true,
    message: 'เพิ่มข้อมูลตัวอย่างครบทุกตารางลง Supabase เรียบร้อยแล้ว',
  };
}

export function generateTicketCode(): string {
  const year = new Date().getFullYear();
  const num = Math.floor(100 + Math.random() * 900);
  return `TK-${year}-${num}`;
}

export function findNearestTechnician(
  lat: number,
  lng: number,
  businessType: string,
  technicians: Technician[]
): Technician | null {
  if (technicians.length === 0) return null;
  const scored = [...technicians].sort((a, b) => {
    const aUnitMatch = a.business_unit === businessType ? -5 : 0;
    const bUnitMatch = b.business_unit === businessType ? -5 : 0;
    const aAvail = a.status === 'available' ? -3 : a.status === 'busy' ? 2 : 20;
    const bAvail = b.status === 'available' ? -3 : b.status === 'busy' ? 2 : 20;
    const aDist = calculateDistanceKm(lat, lng, a.current_lat, a.current_lng);
    const bDist = calculateDistanceKm(lat, lng, b.current_lat, b.current_lng);
    return aUnitMatch + aAvail + aDist - (bUnitMatch + bAvail + bDist);
  });
  return scored[0] ?? null;
}

export function formatLineStatusMessage(
  template: string,
  ticket: Partial<Ticket>,
  tech?: Technician | null
): string {
  const scheduledLabel = ticket.scheduled_at
    ? new Date(ticket.scheduled_at).toLocaleString('th-TH', {
        dateStyle: 'short',
        timeStyle: 'short',
      })
    : 'ตามคิวนัดหมาย';
  return template
    .replaceAll('{{ticket_code}}', ticket.ticket_code || 'TK-NEW')
    .replaceAll('{{tech_name}}', tech?.full_name || 'ทีมช่างภาคสนาม')
    .replaceAll('{{location_name}}', ticket.location_name || 'หน้างาน')
    .replaceAll('{{scheduled_at}}', scheduledLabel);
}

export async function insertTicketRecord(
  payload: Omit<Ticket, 'id' | 'created_at' | 'updated_at'>,
  tablesReady: boolean
): Promise<Ticket> {
  const now = new Date().toISOString();
  if (!tablesReady) {
    return {
      ...payload,
      id: crypto.randomUUID(),
      created_at: now,
      updated_at: now,
    };
  }

  const { data, error } = await fieldServiceDb
    .from('tickets')
    .insert({ ...payload, updated_at: now })
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'ไม่สามารถบันทึกใบแจ้งซ่อมได้');
  }
  return data as Ticket;
}

export async function updateTicketRecord(
  id: string,
  updates: Partial<Ticket>,
  tablesReady: boolean
): Promise<Ticket | null> {
  const now = new Date().toISOString();
  if (!tablesReady) {
    return null;
  }

  const { data, error } = await fieldServiceDb
    .from('tickets')
    .update({ ...updates, updated_at: now })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }
  return data as Ticket;
}

export async function deleteTicketRecord(
  id: string,
  tablesReady: boolean
): Promise<void> {
  if (!tablesReady) return;
  const { error } = await fieldServiceDb.from('tickets').delete().eq('id', id);
  if (error) {
    throw new Error(error.message);
  }
}

export async function createNotificationLog(
  logInput: Omit<NotificationLog, 'id' | 'created_at'>,
  tablesReady: boolean
): Promise<NotificationLog> {
  const now = new Date().toISOString();
  if (!tablesReady) {
    return {
      ...logInput,
      id: crypto.randomUUID(),
      created_at: now,
    };
  }

  const { data, error } = await fieldServiceDb
    .from('notification_logs')
    .insert(logInput)
    .select()
    .single();

  if (error || !data) {
    return {
      ...logInput,
      id: crypto.randomUUID(),
      created_at: now,
    };
  }
  return data as NotificationLog;
}

export async function clearNotificationLogs(tablesReady: boolean): Promise<void> {
  if (!tablesReady) return;
  const { error } = await fieldServiceDb
    .from('notification_logs')
    .delete()
    .neq('ticket_code', '__never__');
  if (error) {
    throw new Error(error.message);
  }
}

export function buildLineFlexPayload(
  ticket: Ticket,
  statusItem: TicketStatusItem | undefined,
  tech: Technician | null | undefined,
  messageBody: string
): Record<string, unknown> {
  return {
    to: ticket.line_user_id || 'U_CUSTOMER_DEFAULT',
    messages: [
      {
        type: 'flex',
        altText: `[${ticket.ticket_code}] ${statusItem?.status_name_th || ticket.status_code}`,
        contents: {
          type: 'bubble',
          header: {
            type: 'box',
            layout: 'vertical',
            contents: [
              {
                type: 'text',
                text: `อัปเดตสถานะงานซ่อม ${ticket.ticket_code}`,
                weight: 'bold',
                size: 'sm',
                color: statusItem?.color_hex || '#2563EB',
              },
            ],
          },
          body: {
            type: 'box',
            layout: 'vertical',
            contents: [
              { type: 'text', text: ticket.title, weight: 'bold', size: 'md', wrap: true },
              { type: 'text', text: messageBody, size: 'sm', wrap: true, margin: 'md' },
              {
                type: 'text',
                text: `ช่างผู้รับผิดชอบ: ${tech?.full_name || 'รอจัดสรรช่าง'}`,
                size: 'xs',
                color: '#64748B',
                margin: 'md',
              },
            ],
          },
        },
      },
    ],
  };
}

export function getChannelDisplayName(channel: string): string {
  switch (channel) {
    case NotificationChannel.LINE_OA:
      return 'LINE Official Account';
    case NotificationChannel.APP_PUSH:
      return 'App Push (ช่างภาคสนาม)';
    case NotificationChannel.WEBHOOK:
      return 'LINE LIFF Webhook';
    default:
      return channel;
  }
}
