export enum BusinessType {
  CONDO = 'นิติบุคคลอาคารชุด',
  APPLIANCE = 'ศูนย์บริการเครื่องใช้ไฟฟ้า',
  FACTORY = 'บริการซ่อมบำรุงโรงงาน',
}

export enum TicketPriority {
  LOW = 'low',
  NORMAL = 'normal',
  URGENT = 'urgent',
}

export enum TechnicianStatus {
  AVAILABLE = 'available',
  BUSY = 'busy',
  OFFLINE = 'offline',
}

export enum NotificationChannel {
  LINE_OA = 'LINE_OA',
  APP_PUSH = 'APP_PUSH',
  WEBHOOK = 'WEBHOOK',
}

export interface TicketStatusItem {
  id: string;
  status_code: string;
  status_name_th: string;
  status_name_en: string;
  sort_order: number;
  color_hex: string;
  line_notify_template: string;
  description: string;
  created_at?: string;
}

export interface Technician {
  id: string;
  tech_code: string;
  full_name: string;
  phone: string;
  specialty: string;
  business_unit: string;
  line_user_id: string;
  avatar_url: string;
  current_lat: number;
  current_lng: number;
  status: TechnicianStatus | string;
  created_at?: string;
}

export interface Ticket {
  id: string;
  ticket_code: string;
  customer_name: string;
  customer_phone: string;
  line_user_id: string;
  business_type: BusinessType | string;
  location_name: string;
  address: string;
  latitude: number;
  longitude: number;
  title: string;
  description: string;
  priority: TicketPriority | string;
  status_code: string;
  technician_id: string | null;
  scheduled_at: string | null;
  photo_url: string;
  after_photo_url: string;
  resolution_notes: string;
  source_channel: string;
  created_at: string;
  updated_at: string;
}

export interface NotificationLog {
  id: string;
  ticket_id: string | null;
  ticket_code: string;
  channel: NotificationChannel | string;
  recipient_type: 'customer' | 'technician' | 'system' | string;
  recipient_name: string;
  message_title: string;
  message_body: string;
  payload_json: Record<string, unknown>;
  delivery_status: string;
  created_at: string;
}

export interface CompressedImageResult {
  blob: Blob;
  dataUrl: string;
  fileName: string;
  originalBytes: number;
  compressedBytes: number;
  savingsPercent: number;
  width: number;
  height: number;
  uploadedUrl: string;
  storageSource: 'supabase_storage' | 'compressed_inline';
}

export interface DatabaseHealth {
  connected: boolean;
  tablesReady: boolean;
  storageReady: boolean;
  message: string;
  checkedAt: string;
}
