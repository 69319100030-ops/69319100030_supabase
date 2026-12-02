import React, { useEffect, useState } from 'react';
import { Loader2, Trash2, X } from 'lucide-react';
import {
  BusinessType,
  Technician,
  Ticket,
  TicketPriority,
  TicketStatusItem,
} from '../types/service';
import { PRESET_LOCATIONS } from '../utils/geo';
import { ImageUploader } from './ImageUploader';

interface TicketModalProps {
  isOpen: boolean;
  ticket: Ticket | null;
  technicians: Technician[];
  statuses: TicketStatusItem[];
  saving: boolean;
  onClose: () => void;
  onSave: (
    data: {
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
  ) => Promise<void>;
  onDelete: (ticket: Ticket) => Promise<void>;
}

export const TicketModal: React.FC<TicketModalProps> = ({
  isOpen,
  ticket,
  technicians,
  statuses,
  saving,
  onClose,
  onSave,
  onDelete,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [lineUserId, setLineUserId] = useState('');
  const [businessType, setBusinessType] = useState<string>(BusinessType.CONDO);
  const [locationName, setLocationName] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState<number>(13.7422);
  const [longitude, setLongitude] = useState<number>(100.5625);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<string>(TicketPriority.NORMAL);
  const [statusCode, setStatusCode] = useState<string>('NEW');
  const [technicianId, setTechnicianId] = useState<string>('');
  const [scheduledLocal, setScheduledLocal] = useState<string>('');
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [afterPhotoUrl, setAfterPhotoUrl] = useState<string>('');
  const [resolutionNotes, setResolutionNotes] = useState<string>('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setConfirmDelete(false);
    if (ticket) {
      setCustomerName(ticket.customer_name);
      setCustomerPhone(ticket.customer_phone);
      setLineUserId(ticket.line_user_id);
      setBusinessType(ticket.business_type);
      setLocationName(ticket.location_name);
      setAddress(ticket.address);
      setLatitude(ticket.latitude);
      setLongitude(ticket.longitude);
      setTitle(ticket.title);
      setDescription(ticket.description);
      setPriority(ticket.priority);
      setStatusCode(ticket.status_code);
      setTechnicianId(ticket.technician_id || '');
      setScheduledLocal(
        ticket.scheduled_at
          ? new Date(ticket.scheduled_at).toISOString().slice(0, 16)
          : ''
      );
      setPhotoUrl(ticket.photo_url);
      setAfterPhotoUrl(ticket.after_photo_url);
      setResolutionNotes(ticket.resolution_notes);
    } else {
      const defaultLoc = PRESET_LOCATIONS[0];
      setCustomerName('');
      setCustomerPhone('');
      setLineUserId('U_LINE_NEW_USER');
      setBusinessType(BusinessType.CONDO);
      setLocationName(defaultLoc.name);
      setAddress(defaultLoc.address);
      setLatitude(defaultLoc.lat);
      setLongitude(defaultLoc.lng);
      setTitle('');
      setDescription('');
      setPriority(TicketPriority.NORMAL);
      setStatusCode('NEW');
      setTechnicianId('');
      const defaultSchedule = new Date(Date.now() + 2 * 3600 * 1000)
        .toISOString()
        .slice(0, 16);
      setScheduledLocal(defaultSchedule);
      setPhotoUrl('');
      setAfterPhotoUrl('');
      setResolutionNotes('');
    }
  }, [ticket, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !title.trim()) return;
    await onSave(
      {
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim() || '080-000-0000',
        line_user_id: lineUserId.trim(),
        business_type: businessType,
        location_name: locationName.trim() || 'หน้างานลูกค้า',
        address: address.trim() || '-',
        latitude,
        longitude,
        title: title.trim(),
        description: description.trim(),
        priority,
        status_code: statusCode,
        technician_id: technicianId || null,
        scheduled_at: scheduledLocal ? new Date(scheduledLocal).toISOString() : null,
        photo_url: photoUrl,
        after_photo_url: afterPhotoUrl,
        resolution_notes: resolutionNotes.trim(),
      },
      ticket
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {ticket
                ? `จัดการใบแจ้งซ่อม ${ticket.ticket_code}`
                : 'สร้างใบแจ้งซ่อมใหม่'}
            </h2>
            <p className="text-xs text-slate-500">
              บันทึกข้อมูลลง Supabase และแจ้งเตือนสถานะกลับไปยัง LINE อัตโนมัติ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ชื่อลูกค้า / นิติบุคคล / โรงงาน *
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                เบอร์โทรติดต่อ
              </label>
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ประเภทธุรกิจ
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
                ความเร่งด่วน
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

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                สถานะงานซ่อม
              </label>
              <select
                value={statusCode}
                onChange={(e) => setStatusCode(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-500"
              >
                {statuses.map((st) => (
                  <option key={st.status_code} value={st.status_code}>
                    {st.status_name_th}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              หัวข้องานแจ้งซ่อม *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น คอยล์ร้อนแอร์เสียงดัง, ปั๊มลม Overheat"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              รายละเอียดอาการ
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                สถานที่ / อาคาร / โรงงาน
              </label>
              <input
                type="text"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                มอบหมายช่างภาคสนาม
              </label>
              <select
                value={technicianId}
                onChange={(e) => setTechnicianId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-500"
              >
                <option value="">-- ยังไม่ระบุช่าง --</option>
                {technicians.map((tech) => (
                  <option key={tech.id} value={tech.id}>
                    {tech.full_name} ({tech.specialty})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                เวลานัดหมายเข้าซ่อม
              </label>
              <input
                type="datetime-local"
                value={scheduledLocal}
                onChange={(e) => setScheduledLocal(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                พิกัด GPS Latitude
              </label>
              <input
                type="number"
                step="0.0001"
                value={latitude}
                onChange={(e) => setLatitude(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                พิกัด GPS Longitude
              </label>
              <input
                type="number"
                step="0.0001"
                value={longitude}
                onChange={(e) => setLongitude(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <ImageUploader
              label="ภาพถ่ายก่อนซ่อม (บีบอัดอัตโนมัติ)"
              value={photoUrl}
              onChange={setPhotoUrl}
              folderPrefix="before-repair"
            />
            <ImageUploader
              label="ภาพถ่ายหลังซ่อม (บีบอัดอัตโนมัติ)"
              value={afterPhotoUrl}
              onChange={setAfterPhotoUrl}
              folderPrefix="after-repair"
            />
          </div>

          {ticket && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                บันทึกผลการซ่อม
              </label>
              <textarea
                rows={2}
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>
          )}

          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            {ticket ? (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => onDelete(ticket)}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors disabled:opacity-60"
                  >
                    ยืนยันลบใบงานนี้
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-3 py-2 text-xs text-slate-600 hover:text-slate-900"
                  >
                    ยกเลิก
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  ลบรายการ
                </button>
              )
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                ปิด
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-60"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {ticket ? 'บันทึกการแก้ไข' : 'สร้างใบแจ้งซ่อม'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
