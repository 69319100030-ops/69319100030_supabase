/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Database,
  LayoutDashboard,
  Loader2,
  MapPin,
  Menu,
  MessageSquareCode,
  Plus,
  RefreshCw,
  Wrench,
  X,
} from 'lucide-react';
import {
  DatabaseHealth,
  NotificationChannel,
  NotificationLog,
  Technician,
  Ticket,
  TicketStatusItem,
} from './types/service';
import {
  SEED_NOTIFICATION_LOGS,
  SEED_TECHNICIANS,
  SEED_TICKETS,
  SEED_TICKET_STATUSES,
} from './data/sampleData';
import {
  buildLineFlexPayload,
  clearNotificationLogs,
  createNotificationLog,
  deleteTicketRecord,
  fetchAllData,
  findNearestTechnician,
  formatLineStatusMessage,
  generateTicketCode,
  insertTicketRecord,
  seedSampleDataToSupabase,
  updateTicketRecord,
} from './services/repairService';
import { OverviewDashboard } from './components/OverviewDashboard';
import { FieldServiceMapView } from './components/FieldServiceMapView';
import { LineWebhookConsole } from './components/LineWebhookConsole';
import { PushNotificationCenter } from './components/PushNotificationCenter';
import { DatabaseSetupPanel } from './components/DatabaseSetupPanel';
import { TicketModal } from './components/TicketModal';

type NavTab = 'overview' | 'field' | 'line' | 'push' | 'database';

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ReactNode }[] = [
  {
    id: 'overview',
    label: 'แดชบอร์ดภาพรวม',
    icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'field',
    label: 'ช่างภาคสนาม & GPS',
    icon: <MapPin className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'line',
    label: 'LINE LIFF & Webhook',
    icon: <MessageSquareCode className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'push',
    label: 'Push Notification',
    icon: <Bell className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'database',
    label: 'ฐานข้อมูล & SQL',
    icon: <Database className="w-4 h-4 shrink-0" />,
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [statuses, setStatuses] = useState<TicketStatusItem[]>(SEED_TICKET_STATUSES);
  const [technicians, setTechnicians] = useState<Technician[]>(SEED_TECHNICIANS);
  const [tickets, setTickets] = useState<Ticket[]>(SEED_TICKETS);
  const [logs, setLogs] = useState<NotificationLog[]>(SEED_NOTIFICATION_LOGS);
  const [health, setHealth] = useState<DatabaseHealth>({
    connected: true,
    tablesReady: false,
    storageReady: false,
    message: 'กำลังตรวจสอบการเชื่อมต่อ Supabase...',
    checkedAt: new Date().toISOString(),
  });

  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [savingModal, setSavingModal] = useState(false);

  const [selectedMapTicketId, setSelectedMapTicketId] = useState<string | null>(
    SEED_TICKETS[0]?.id || null
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTicket, setEditingTicket] = useState<Ticket | null>(null);

  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const bundle = await fetchAllData();
      setStatuses(bundle.statuses);
      setTechnicians(bundle.technicians);
      setTickets(bundle.tickets);
      setLogs(bundle.logs);
      setHealth(bundle.health);
      if (bundle.tickets.length > 0) {
        setSelectedMapTicketId((prev) => prev || bundle.tickets[0].id);
      }
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลได้'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeNavLabel = useMemo(() => {
    return NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'แดชบอร์ดภาพรวม';
  }, [activeTab]);

  const handleUpdateFieldJob = async (
    ticket: Ticket,
    updates: Partial<Ticket>,
    notifyCustomer: boolean
  ) => {
    setUpdatingId(ticket.id);
    try {
      const updatedFromDb = await updateTicketRecord(
        ticket.id,
        updates,
        health.tablesReady
      );
      const mergedTicket: Ticket = updatedFromDb || {
        ...ticket,
        ...updates,
        updated_at: new Date().toISOString(),
      };

      setTickets((prev) =>
        prev.map((t) => (t.id === ticket.id ? mergedTicket : t))
      );

      if (notifyCustomer && updates.status_code) {
        const statusItem = statuses.find(
          (s) => s.status_code === updates.status_code
        );
        const tech = technicians.find(
          (t) => t.id === mergedTicket.technician_id
        );
        const msgBody = formatLineStatusMessage(
          statusItem?.line_notify_template ||
            'อัปเดตสถานะงาน {{ticket_code}} เป็น {{status}}',
          mergedTicket,
          tech
        );
        const createdLog = await createNotificationLog(
          {
            ticket_id: mergedTicket.id,
            ticket_code: mergedTicket.ticket_code,
            channel: NotificationChannel.LINE_OA,
            recipient_type: 'customer',
            recipient_name: mergedTicket.customer_name,
            message_title: `อัปเดตสถานะ ${mergedTicket.ticket_code} — ${
              statusItem?.status_name_th || mergedTicket.status_code
            }`,
            message_body: msgBody,
            payload_json: buildLineFlexPayload(
              mergedTicket,
              statusItem,
              tech,
              msgBody
            ),
            delivery_status: 'sent',
          },
          health.tablesReady
        );
        setLogs((prev) => [createdLog, ...prev]);
        showToast(
          'success',
          `อัปเดตสถานะ ${mergedTicket.ticket_code} และส่งแจ้งเตือน LINE ลูกค้าแล้ว`
        );
      } else {
        showToast('success', `บันทึกข้อมูลงาน ${mergedTicket.ticket_code} แล้ว`);
      }
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'อัปเดตสถานะไม่สำเร็จ'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleQuickAssignTech = async (ticket: Ticket, techId: string) => {
    const nextTechId = techId || null;
    const nextStatus =
      nextTechId && ticket.status_code === 'NEW'
        ? 'ASSIGNED'
        : ticket.status_code;
    await handleUpdateFieldJob(
      ticket,
      { technician_id: nextTechId, status_code: nextStatus },
      Boolean(nextTechId)
    );
  };

  const handleSaveTicketModal = async (
    formData: {
      customer_name: string;
      customer_phone: string;
      line_user_id: string;
      business_type: string;
      location_name: string;
      address: string;
      latitude: number;
      longitude: number;
      title: string;
      description: string;
      priority: string;
      status_code: string;
      technician_id: string | null;
      scheduled_at: string | null;
      photo_url: string;
      after_photo_url: string;
      resolution_notes: string;
    },
    existingTicket: Ticket | null
  ) => {
    setSavingModal(true);
    try {
      if (existingTicket) {
        const statusChanged =
          formData.status_code !== existingTicket.status_code;
        await handleUpdateFieldJob(existingTicket, formData, statusChanged);
      } else {
        const ticketCode = generateTicketCode();
        const created = await insertTicketRecord(
          {
            ticket_code: ticketCode,
            ...formData,
            source_channel: 'WEB_PORTAL',
          },
          health.tablesReady
        );
        setTickets((prev) => [created, ...prev]);
        setSelectedMapTicketId(created.id);
        showToast('success', `สร้างใบแจ้งซ่อม ${created.ticket_code} สำเร็จ`);
      }
      setModalOpen(false);
      setEditingTicket(null);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลได้'
      );
    } finally {
      setSavingModal(false);
    }
  };

  const handleDeleteTicket = async (ticket: Ticket) => {
    setSavingModal(true);
    try {
      await deleteTicketRecord(ticket.id, health.tablesReady);
      setTickets((prev) => prev.filter((t) => t.id !== ticket.id));
      setLogs((prev) => prev.filter((l) => l.ticket_id !== ticket.id));
      setModalOpen(false);
      setEditingTicket(null);
      showToast('success', `ลบใบแจ้งซ่อม ${ticket.ticket_code} เรียบร้อยแล้ว`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'ลบรายการไม่สำเร็จ'
      );
    } finally {
      setSavingModal(false);
    }
  };

  const handleLineLiffWebhookSubmit = async (input: {
    customer_name: string;
    customer_phone: string;
    line_user_id: string;
    business_type: string;
    location_name: string;
    address: string;
    latitude: number;
    longitude: number;
    title: string;
    description: string;
    priority: string;
    photo_url: string;
  }) => {
    const nearestTech = findNearestTechnician(
      input.latitude,
      input.longitude,
      input.business_type,
      technicians
    );
    const ticketCode = generateTicketCode();
    const initialStatus = nearestTech ? 'ASSIGNED' : 'NEW';
    const scheduledAt = new Date(Date.now() + 90 * 60000).toISOString();

    const createdTicket = await insertTicketRecord(
      {
        ticket_code: ticketCode,
        ...input,
        status_code: initialStatus,
        technician_id: nearestTech?.id || null,
        scheduled_at: scheduledAt,
        after_photo_url: '',
        resolution_notes: '',
        source_channel: 'LINE_LIFF',
      },
      health.tablesReady
    );

    setTickets((prev) => [createdTicket, ...prev]);
    setSelectedMapTicketId(createdTicket.id);

    const statusObj = statuses.find((s) => s.status_code === initialStatus);
    const replyText = formatLineStatusMessage(
      statusObj?.line_notify_template ||
        'ได้รับแจ้งซ่อม {{ticket_code}} แล้ว ช่าง {{tech_name}} จะเข้าตรวจสอบตามนัดหมาย',
      createdTicket,
      nearestTech
    );

    const webhookLog = await createNotificationLog(
      {
        ticket_id: createdTicket.id,
        ticket_code: createdTicket.ticket_code,
        channel: NotificationChannel.WEBHOOK,
        recipient_type: 'customer',
        recipient_name: createdTicket.customer_name,
        message_title: `รับแจ้งซ่อม LINE LIFF (${createdTicket.ticket_code})`,
        message_body: replyText,
        payload_json: buildLineFlexPayload(
          createdTicket,
          statusObj,
          nearestTech,
          replyText
        ),
        delivery_status: 'sent',
      },
      health.tablesReady
    );

    const techLogs: NotificationLog[] = [webhookLog];
    if (nearestTech) {
      const pushLog = await createNotificationLog(
        {
          ticket_id: createdTicket.id,
          ticket_code: createdTicket.ticket_code,
          channel: NotificationChannel.APP_PUSH,
          recipient_type: 'technician',
          recipient_name: nearestTech.full_name,
          message_title: `จ่ายงานอัตโนมัติจาก LINE LIFF — ${createdTicket.ticket_code}`,
          message_body: `${createdTicket.title} ณ ${createdTicket.location_name}`,
          payload_json: {
            ticket_code: createdTicket.ticket_code,
            lat: createdTicket.latitude,
            lng: createdTicket.longitude,
          },
          delivery_status: 'sent',
        },
        health.tablesReady
      );
      techLogs.unshift(pushLog);
    }

    setLogs((prev) => [...techLogs, ...prev]);
    showToast(
      'success',
      `LINE Webhook รับงาน ${createdTicket.ticket_code} และจ่ายงานให้ ${
        nearestTech?.full_name || 'ศูนย์ควบคุม'
      } แล้ว`
    );

    return {
      ticket: createdTicket,
      assignedTech: nearestTech,
      replyText,
    };
  };

  const handleSendAppointmentPush = async (params: {
    ticket: Ticket;
    technician: Technician | null;
    sendToTechApp: boolean;
    sendToCustomerLine: boolean;
    customMessage: string;
  }) => {
    const newLogs: NotificationLog[] = [];
    if (params.sendToTechApp) {
      const techLog = await createNotificationLog(
        {
          ticket_id: params.ticket.id,
          ticket_code: params.ticket.ticket_code,
          channel: NotificationChannel.APP_PUSH,
          recipient_type: 'technician',
          recipient_name: params.technician?.full_name || 'ทีมช่างภาคสนาม',
          message_title: `เตือนเวลานัดหมายงาน ${params.ticket.ticket_code}`,
          message_body: `${params.customMessage} (${params.ticket.location_name})`,
          payload_json: {
            ticket_code: params.ticket.ticket_code,
            scheduled_at: params.ticket.scheduled_at,
          },
          delivery_status: 'sent',
        },
        health.tablesReady
      );
      newLogs.push(techLog);
    }

    if (params.sendToCustomerLine) {
      const lineLog = await createNotificationLog(
        {
          ticket_id: params.ticket.id,
          ticket_code: params.ticket.ticket_code,
          channel: NotificationChannel.LINE_OA,
          recipient_type: 'customer',
          recipient_name: params.ticket.customer_name,
          message_title: `แจ้งเตือนนัดหมายช่าง — ${params.ticket.ticket_code}`,
          message_body: params.customMessage,
          payload_json: {
            to: params.ticket.line_user_id,
            ticket_code: params.ticket.ticket_code,
          },
          delivery_status: 'sent',
        },
        health.tablesReady
      );
      newLogs.push(lineLog);
    }

    setLogs((prev) => [...newLogs, ...prev]);
    showToast('success', 'ส่ง Push Notification เรียบร้อยแล้ว');
  };

  const handleClearLogs = async () => {
    await clearNotificationLogs(health.tablesReady);
    setLogs([]);
    showToast('success', 'ล้างประวัติการแจ้งเตือนเรียบร้อย');
  };

  const handleSeedSampleData = async () => {
    setSeeding(true);
    try {
      const res = await seedSampleDataToSupabase();
      if (res.success) {
        await loadData();
      }
      return res;
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Wrench className="w-4 h-4" />
          </div>
          <span className="text-base font-semibold tracking-tight text-slate-900 whitespace-nowrap">
            FixFlow FieldOps
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
          <div className="font-medium text-slate-700">รองรับธุรกิจบริการครบวงจร</div>
          <div>นิติบุคคล · เครื่องใช้ไฟฟ้า · โรงงาน</div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden bg-slate-900/40 backdrop-blur-xs">
          <div className="w-72 h-full bg-white border-r border-slate-200 p-4 flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <span className="text-base font-semibold text-slate-900">
                FixFlow FieldOps
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="ปิดเมนู"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="mt-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                      active
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar Contract */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="เปิดเมนู"
              className="lg:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-400 hidden sm:inline">ระบบแจ้งซ่อม</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-semibold text-slate-900 truncate">
                {activeNavLabel}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadData()}
              title="ดึงข้อมูลล่าสุดจาก Supabase"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors whitespace-nowrap"
            >
              {loading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">ซิงค์ข้อมูล</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingTicket(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              แจ้งซ่อมใหม่
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-5">
          {/* Actionable Supabase Setup Banner if SQL hasn't been executed yet */}
          {!loading && !health.tablesReady && activeTab !== 'database' && (
            <div className="bg-amber-50/90 border border-amber-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
              <div className="flex items-start sm:items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  กำลังทำงานด้วยข้อมูลจำลองชั่วคราว เนื่องจากยังไม่ได้รันสคริปต์ SQL สร้างตารางใน
                  Supabase Project ของคุณ
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('database')}
                className="px-3 py-1.5 font-medium text-amber-900 bg-amber-200/70 hover:bg-amber-200 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
              >
                เปิดหน้าคัดลอก SQL & ตั้งค่า
              </button>
            </div>
          )}

          {/* Toast Notification */}
          {toast && (
            <div
              role="status"
              className={`rounded-xl border px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 ${
                toast.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              <div className="flex items-center gap-2">
                {toast.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                )}
                <span>{toast.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-slate-500 hover:text-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <OverviewDashboard
              tickets={tickets}
              technicians={technicians}
              statuses={statuses}
              loading={loading}
              updatingId={updatingId}
              onOpenNewTicket={() => {
                setEditingTicket(null);
                setModalOpen(true);
              }}
              onSelectTicket={(ticket) => {
                setEditingTicket(ticket);
                setModalOpen(true);
              }}
              onQuickStatusChange={(ticket, nextStatus) =>
                handleUpdateFieldJob(ticket, { status_code: nextStatus }, true)
              }
              onQuickAssignTech={handleQuickAssignTech}
              onOpenMapForTicket={(ticket) => {
                setSelectedMapTicketId(ticket.id);
                setActiveTab('field');
              }}
            />
          )}

          {activeTab === 'field' && (
            <FieldServiceMapView
              tickets={tickets}
              technicians={technicians}
              statuses={statuses}
              selectedTicketId={selectedMapTicketId}
              onSelectTicketId={setSelectedMapTicketId}
              updatingId={updatingId}
              onUpdateFieldJob={handleUpdateFieldJob}
            />
          )}

          {activeTab === 'line' && (
            <LineWebhookConsole
              technicians={technicians}
              statuses={statuses}
              logs={logs}
              onSubmitLineLiffTicket={handleLineLiffWebhookSubmit}
            />
          )}

          {activeTab === 'push' && (
            <PushNotificationCenter
              tickets={tickets}
              technicians={technicians}
              logs={logs}
              onSendAppointmentPush={handleSendAppointmentPush}
              onClearLogs={handleClearLogs}
            />
          )}

          {activeTab === 'database' && (
            <DatabaseSetupPanel
              health={health}
              checking={loading}
              seeding={seeding}
              onRecheck={loadData}
              onSeedSampleData={handleSeedSampleData}
            />
          )}
        </main>
      </div>

      {/* Create / Edit Ticket Modal */}
      <TicketModal
        isOpen={modalOpen}
        ticket={editingTicket}
        technicians={technicians}
        statuses={statuses}
        saving={savingModal}
        onClose={() => {
          setModalOpen(false);
          setEditingTicket(null);
        }}
        onSave={handleSaveTicketModal}
        onDelete={handleDeleteTicket}
      />
    </div>
  );
}
