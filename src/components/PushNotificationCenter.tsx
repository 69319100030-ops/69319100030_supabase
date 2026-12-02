import React, { useMemo, useState } from 'react';
import {
  Bell,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Send,
  Smartphone,
  Trash2,
} from 'lucide-react';
import {
  NotificationChannel,
  NotificationLog,
  Technician,
  Ticket,
} from '../types/service';
import { getChannelDisplayName } from '../services/repairService';

interface PushNotificationCenterProps {
  tickets: Ticket[];
  technicians: Technician[];
  logs: NotificationLog[];
  onSendAppointmentPush: (params: {
    ticket: Ticket;
    technician: Technician | null;
    sendToTechApp: boolean;
    sendToCustomerLine: boolean;
    customMessage: string;
  }) => Promise<void>;
  onClearLogs: () => Promise<void>;
}

const REMINDER_TEMPLATES = [
  {
    label: 'แจ้งเตือนก่อนนัด 30 นาที',
    text: 'แจ้งเตือนเวลานัดหมาย: อีก 30 นาที ช่างภาคสนามจะเข้าดำเนินการหน้างาน กรุณาเตรียมความพร้อมพื้นที่ครับ',
  },
  {
    label: 'ยืนยันเวลานัดเข้าซ่อมวันนี้',
    text: 'ยืนยันคิวนัดหมายบริการซ่อมบำรุงวันนี้ ช่างจะโทรติดต่อแจ้งล่วงหน้าก่อนเข้าหน้างาน 15 นาทีครับ',
  },
  {
    label: 'แจ้งช่างรับงานเร่งด่วน',
    text: 'งานเร่งด่วนเข้าใหม่! กรุณาตรวจสอบพิกัด GPS และกดยืนยันการเดินทางในแอปช่างทันที',
  },
];

export const PushNotificationCenter: React.FC<PushNotificationCenterProps> = ({
  tickets,
  technicians,
  logs,
  onSendAppointmentPush,
  onClearLogs,
}) => {
  const scheduledTickets = useMemo(() => {
    return tickets.filter((t) => t.status_code !== 'COMPLETED');
  }, [tickets]);

  const [selectedTicketId, setSelectedTicketId] = useState<string>(
    scheduledTickets[0]?.id || tickets[0]?.id || ''
  );
  const [sendToTechApp, setSendToTechApp] = useState(true);
  const [sendToCustomerLine, setSendToCustomerLine] = useState(true);
  const [customMessage, setCustomMessage] = useState(REMINDER_TEMPLATES[0].text);
  const [channelFilter, setChannelFilter] = useState<string>('ALL');
  const [sending, setSending] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [sentBanner, setSentBanner] = useState<string | null>(null);

  const selectedTicket = useMemo(() => {
    return (
      tickets.find((t) => t.id === selectedTicketId) ||
      scheduledTickets[0] ||
      tickets[0] ||
      null
    );
  }, [tickets, scheduledTickets, selectedTicketId]);

  const assignedTech = useMemo(() => {
    if (!selectedTicket?.technician_id) return null;
    return technicians.find((t) => t.id === selectedTicket.technician_id) || null;
  }, [selectedTicket, technicians]);

  const filteredLogs = useMemo(() => {
    if (channelFilter === 'ALL') return logs;
    return logs.filter((l) => l.channel === channelFilter);
  }, [logs, channelFilter]);

  const handleDispatchPush = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || (!sendToTechApp && !sendToCustomerLine)) return;
    setSending(true);
    setSentBanner(null);
    try {
      await onSendAppointmentPush({
        ticket: selectedTicket,
        technician: assignedTech,
        sendToTechApp,
        sendToCustomerLine,
        customMessage: customMessage.trim() || REMINDER_TEMPLATES[0].text,
      });
      setSentBanner(
        `ส่งแจ้งเตือนนัดหมายงาน ${selectedTicket.ticket_code} เรียบร้อยแล้ว`
      );
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    setClearing(true);
    try {
      await onClearLogs();
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: Push Dispatch Composer */}
      <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center gap-2">
          <Bell className="w-4 h-4 text-blue-600" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              ส่ง Push Notification เตือนนัดหมาย
            </h2>
            <p className="text-xs text-slate-500">
              ส่งแจ้งเตือนพร้อมกันไปยังแอปช่างภาคสนามและ LINE ลูกค้า
            </p>
          </div>
        </div>

        <form onSubmit={handleDispatchPush} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              เลือกรายการใบแจ้งซ่อมที่มีนัดหมาย
            </label>
            <select
              value={selectedTicket?.id || ''}
              onChange={(e) => setSelectedTicketId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-500"
            >
              {tickets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.ticket_code} — {t.title} ({t.customer_name})
                </option>
              ))}
            </select>
          </div>

          {selectedTicket && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs space-y-1">
              <div className="flex items-center justify-between text-slate-700 font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarClock className="w-3.5 h-3.5 text-blue-600" />
                  เวลานัดหมาย
                </span>
                <span className="font-mono tabular-nums">
                  {selectedTicket.scheduled_at
                    ? new Date(selectedTicket.scheduled_at).toLocaleString('th-TH', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })
                    : 'ยังไม่กำหนดเวลา'}
                </span>
              </div>
              <div className="text-slate-500">
                ลูกค้า: {selectedTicket.customer_name} · ช่าง:{' '}
                {assignedTech?.full_name || 'ยังไม่ระบุช่าง'}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              ช่องทางปลายทาง
            </label>
            <label className="flex items-center gap-2.5 p-2.5 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
              <input
                type="checkbox"
                checked={sendToTechApp}
                onChange={(e) => setSendToTechApp(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <Smartphone className="w-4 h-4 text-slate-500 shrink-0" />
              <div className="text-xs">
                <div className="font-medium text-slate-900">
                  แอปช่างภาคสนาม (Mobile App Push)
                </div>
                <div className="text-slate-500">
                  ส่งเตือนเข้าเครื่องช่าง:{' '}
                  {assignedTech ? assignedTech.full_name : 'ทีมช่างเวร'}
                </div>
              </div>
            </label>

            <label className="flex items-center gap-2.5 p-2.5 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
              <input
                type="checkbox"
                checked={sendToCustomerLine}
                onChange={(e) => setSendToCustomerLine(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <Send className="w-4 h-4 text-emerald-600 shrink-0" />
              <div className="text-xs">
                <div className="font-medium text-slate-900">
                  LINE ลูกค้า (LINE Messaging API Push)
                </div>
                <div className="text-slate-500">
                  ส่งข้อความถึง: {selectedTicket?.customer_name || '-'}
                </div>
              </div>
            </label>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              เทมเพลตข้อความด่วน
            </label>
            <div className="flex flex-wrap gap-1.5">
              {REMINDER_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => setCustomMessage(tpl.text)}
                  className="px-2.5 py-1 text-xs text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ข้อความแจ้งเตือน
            </label>
            <textarea
              rows={3}
              required
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
            />
          </div>

          {sentBanner && (
            <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{sentBanner}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={sending || !selectedTicket || (!sendToTechApp && !sendToCustomerLine)}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-60"
          >
            {sending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                กำลังส่ง Push Notification...
              </>
            ) : (
              <>
                <Bell className="w-4 h-4" />
                ส่ง Push Notification ทันที
              </>
            )}
          </button>
        </form>
      </div>

      {/* Right: Notification Delivery History */}
      <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              ประวัติการแจ้งเตือน Push & LINE
            </h3>
            <p className="text-xs text-slate-500 tabular-nums">
              ทั้งหมด {filteredLogs.length} รายการ
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              aria-label="กรองตามช่องทาง"
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-blue-500"
            >
              <option value="ALL">ทุกช่องทาง</option>
              <option value={NotificationChannel.APP_PUSH}>App Push ช่าง</option>
              <option value={NotificationChannel.LINE_OA}>LINE OA ลูกค้า</option>
              <option value={NotificationChannel.WEBHOOK}>LINE LIFF Webhook</option>
            </select>

            {logs.length > 0 && (
              <button
                type="button"
                disabled={clearing}
                onClick={handleClear}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100/70 rounded-lg transition-colors disabled:opacity-60"
              >
                {clearing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                ล้างประวัติ
              </button>
            )}
          </div>
        </div>

        <div className="divide-y divide-slate-200 max-h-[560px] overflow-y-auto">
          {filteredLogs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              ไม่มีประวัติการแจ้งเตือนในขณะนี้
            </div>
          ) : (
            filteredLogs.map((log) => (
              <div key={log.id} className="p-4 hover:bg-slate-50/70 transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-blue-700">
                      {log.ticket_code}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-slate-800">
                      {getChannelDisplayName(log.channel)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-700 font-medium">ส่งสำเร็จ</span>
                  </div>
                  <span className="text-xs font-mono text-slate-400 tabular-nums">
                    {new Date(log.created_at).toLocaleString('th-TH', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </span>
                </div>

                <div className="mt-1 text-sm font-medium text-slate-900">
                  {log.message_title}
                </div>
                <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                  {log.message_body}
                </p>
                <div className="mt-1.5 text-xs text-slate-500">
                  ผู้รับ: {log.recipient_name} (
                  {log.recipient_type === 'technician' ? 'ช่างภาคสนาม' : 'ลูกค้า'})
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
