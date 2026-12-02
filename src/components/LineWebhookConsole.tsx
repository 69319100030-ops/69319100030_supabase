import React, { useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Loader2,
  LocateFixed,
  MessageSquareText,
  RotateCcw,
  Send,
  Smartphone,
} from 'lucide-react';
import {
  BusinessType,
  NotificationLog,
  Technician,
  Ticket,
  TicketPriority,
  TicketStatusItem,
} from '../types/service';
import { PRESET_LOCATIONS } from '../utils/geo';
import { ImageUploader } from './ImageUploader';
import { SafeImage } from './SafeImage';

interface LineWebhookConsoleProps {
  technicians: Technician[];
  statuses: TicketStatusItem[];
  logs: NotificationLog[];
  onSubmitLineLiffTicket: (input: {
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
  }) => Promise<{ ticket: Ticket; assignedTech: Technician | null; replyText: string }>;
}

export const LineWebhookConsole: React.FC<LineWebhookConsoleProps> = ({
  logs,
  onSubmitLineLiffTicket,
}) => {
  const [customerName, setCustomerName] = useState('คุณสุรชัย วัฒนากูล (ห้อง 1205)');
  const [customerPhone, setCustomerPhone] = useState('085-221-4409');
  const [lineUserId, setLineUserId] = useState('U_LIFF_SURACHAI_99');
  const [businessType, setBusinessType] = useState<string>(BusinessType.CONDO);
  const [locationName, setLocationName] = useState(PRESET_LOCATIONS[0].name);
  const [address, setAddress] = useState(PRESET_LOCATIONS[0].address);
  const [latitude, setLatitude] = useState<number>(PRESET_LOCATIONS[0].lat);
  const [longitude, setLongitude] = useState<number>(PRESET_LOCATIONS[0].lng);
  const [title, setTitle] = useState('ท่อน้ำทิ้งอ่างล้างหน้าอุดตันและมีน้ำซึม');
  const [description, setDescription] = useState(
    'แจ้งผ่าน LINE LIFF นิติบุคคลอาคารชุด พบน้ำซึมใต้ซิงค์ห้องน้ำ ต้องการช่างเข้าตรวจเช็คช่วงบ่าย'
  );
  const [priority, setPriority] = useState<string>(TicketPriority.NORMAL);
  const [photoUrl, setPhotoUrl] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<{
    ticket: Ticket;
    assignedTech: Technician | null;
    replyText: string;
  } | null>(null);

  const handleLocationPreset = (idx: number) => {
    const loc = PRESET_LOCATIONS[idx];
    if (!loc) return;
    setLocationName(loc.name);
    setAddress(loc.address);
    setLatitude(loc.lat);
    setLongitude(loc.lng);
    setBusinessType(loc.business_type);
  };

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      setGeoError('เบราว์เซอร์ไม่รองรับ GPS Geolocation');
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Math.round(pos.coords.latitude * 10000) / 10000);
        setLongitude(Math.round(pos.coords.longitude * 10000) / 10000);
        setLocating(false);
      },
      () => {
        setGeoError('ไม่สามารถดึงพิกัดปัจจุบันได้ (กรุณาอนุญาตสิทธิ์ Location หรือเลือกพื้นที่ตัวอย่าง)');
        setLocating(false);
      },
      { timeout: 6000 }
    );
  };

  const handleResetForm = () => {
    setCustomerName('');
    setCustomerPhone('');
    setTitle('');
    setDescription('');
    setPhotoUrl('');
    setGeoError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !title.trim()) return;
    setSubmitting(true);
    try {
      const res = await onSubmitLineLiffTicket({
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim() || '080-000-0000',
        line_user_id: lineUserId.trim() || 'U_LIFF_CUSTOMER',
        business_type: businessType,
        location_name: locationName.trim() || 'หน้างานลูกค้า',
        address: address.trim() || '-',
        latitude,
        longitude,
        title: title.trim(),
        description: description.trim(),
        priority,
        photo_url: photoUrl,
      });
      setLastResult(res);
    } finally {
      setSubmitting(false);
    }
  };

  const lineLogs = logs.filter(
    (l) => l.channel === 'LINE_OA' || l.channel === 'WEBHOOK'
  );

  const sampleWebhookPayload = lastResult
    ? {
        event: 'line.liff.ticket_created',
        timestamp: lastResult.ticket.created_at,
        source: {
          type: 'user',
          userId: lastResult.ticket.line_user_id,
        },
        ticket: {
          ticket_code: lastResult.ticket.ticket_code,
          business_type: lastResult.ticket.business_type,
          gps: {
            lat: lastResult.ticket.latitude,
            lng: lastResult.ticket.longitude,
          },
          auto_assigned_technician: lastResult.assignedTech
            ? {
                tech_code: lastResult.assignedTech.tech_code,
                full_name: lastResult.assignedTech.full_name,
              }
            : null,
        },
        line_auto_reply: {
          status: 'delivered',
          message: lastResult.replyText,
        },
      }
    : {
        event: 'line.liff.ready',
        webhook_endpoint: '/api/webhooks/line-liff',
        auto_dispatch: 'nearest_available_technician_by_gps',
        status_sync: 'auto_reply_line_flex_message',
      };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: LINE LIFF Mobile Intake Simulator */}
      <div className="xl:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-emerald-600" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                แบบฟอร์มรับแจ้งซ่อม LINE LIFF (Webhook Intake)
              </h2>
              <p className="text-xs text-slate-500">
                รับข้อมูลจาก LINE ลูกค้า · จับคู่ช่างใกล้สุดอัตโนมัติ · ตอบกลับ LINE ทันที
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetForm}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            ล้างค่าฟอร์ม
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ชื่อผู้แจ้ง / ลูกบ้าน / บริษัท
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="เช่น คุณสมหญิง (ห้อง 502)"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                เบอร์โทรติดต่อ
              </label>
              <input
                type="text"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="08x-xxx-xxxx"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ประเภทธุรกิจบริการ
              </label>
              <select
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-500"
              >
                <option value={BusinessType.CONDO}>{BusinessType.CONDO}</option>
                <option value={BusinessType.APPLIANCE}>{BusinessType.APPLIANCE}</option>
                <option value={BusinessType.FACTORY}>{BusinessType.FACTORY}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                LINE User ID (จาก LIFF Profile)
              </label>
              <input
                type="text"
                value={lineUserId}
                onChange={(e) => setLineUserId(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-slate-50 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-medium text-slate-700">
                เลือกพิกัดหน้างานด่วน หรือใช้ GPS ปัจจุบัน
              </label>
              <button
                type="button"
                disabled={locating}
                onClick={handleUseCurrentGps}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800"
              >
                {locating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LocateFixed className="w-3.5 h-3.5" />
                )}
                ดึงพิกัด GPS ปัจจุบัน
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PRESET_LOCATIONS.slice(0, 4).map((loc, idx) => (
                <button
                  key={loc.name}
                  type="button"
                  onClick={() => handleLocationPreset(idx)}
                  className="px-2.5 py-1 text-xs text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
                >
                  {loc.name}
                </button>
              ))}
            </div>

            {geoError && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5">
                {geoError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                placeholder="ชื่ออาคาร / โรงงาน"
                className="sm:col-span-1 px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
              <input
                type="number"
                step="0.0001"
                value={latitude}
                onChange={(e) => setLatitude(Number(e.target.value))}
                placeholder="Latitude"
                className="px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
              <input
                type="number"
                step="0.0001"
                value={longitude}
                onChange={(e) => setLongitude(Number(e.target.value))}
                placeholder="Longitude"
                className="px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                หัวข้อปัญหา / อาการที่พบ
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="ระบุอาการเสียโดยย่อ"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ระดับความเร่งด่วน
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-500"
              >
                <option value={TicketPriority.URGENT}>เร่งด่วน</option>
                <option value={TicketPriority.NORMAL}>ปกติ</option>
                <option value={TicketPriority.LOW}>ไม่เร่งด่วน</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              รายละเอียดเพิ่มเติม
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
            />
          </div>

          <ImageUploader
            label="แนบภาพถ่ายจุดชำรุด (อัปโหลดจากเครื่อง + บีบอัดอัตโนมัติ)"
            value={photoUrl}
            onChange={setPhotoUrl}
            folderPrefix="line-liff"
          />

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                กำลังส่ง Webhook และจ่ายงานให้ช่างที่ใกล้ที่สุด...
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                ส่งแจ้งซ่อมผ่าน LINE LIFF Webhook
              </>
            )}
          </button>
        </form>
      </div>

      {/* Right: LINE Auto-Reply Flex Preview & Webhook Inspector */}
      <div className="xl:col-span-6 space-y-5">
        {lastResult && (
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-emerald-800 font-medium text-sm">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                รับแจ้งซ่อม {lastResult.ticket.ticket_code} สำเร็จ และตอบกลับ LINE ลูกค้าแล้ว
              </span>
            </div>

            {/* Simulated LINE OA Chat Bubble */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 max-w-md space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-semibold text-emerald-700">LINE Official Account</span>
                <span>อัตโนมัติ</span>
              </div>
              <div className="text-sm font-semibold text-slate-900">
                ยืนยันรับเรื่องแจ้งซ่อม {lastResult.ticket.ticket_code}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {lastResult.replyText}
              </p>
              {lastResult.ticket.photo_url && (
                <SafeImage
                  src={lastResult.ticket.photo_url}
                  alt="ภาพที่ส่งผ่าน LINE LIFF"
                  className="w-full h-28 object-cover rounded-md"
                  compact
                />
              )}
              <div className="pt-1 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>
                  ช่างที่ได้รับมอบหมาย:{' '}
                  <strong className="text-slate-800">
                    {lastResult.assignedTech?.full_name || 'รอจัดสรร'}
                  </strong>
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Webhook Payload Inspector */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center gap-2">
            <Code2 className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              โครงสร้าง Webhook & LINE Messaging API Payload
            </h3>
          </div>
          <pre className="p-4 bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
            {JSON.stringify(sampleWebhookPayload, null, 2)}
          </pre>
        </div>

        {/* Recent LINE Auto-Replies */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquareText className="w-4 h-4 text-emerald-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                ประวัติการส่งสถานะกลับไปยัง LINE ลูกค้า
              </h3>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">
              {lineLogs.length} รายการ
            </span>
          </div>
          <div className="divide-y divide-slate-200 max-h-64 overflow-y-auto">
            {lineLogs.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                ยังไม่มีประวัติการแจ้งเตือน LINE
              </div>
            ) : (
              lineLogs.slice(0, 8).map((log) => (
                <div key={log.id} className="p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-900">
                      {log.message_title}
                    </span>
                    <span className="font-mono text-slate-400 tabular-nums">
                      {new Date(log.created_at).toLocaleTimeString('th-TH', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-slate-600">{log.message_body}</p>
                  <div className="text-slate-400">
                    ผู้รับ: {log.recipient_name} · ช่องทาง: LINE OA
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
