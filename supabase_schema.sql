-- ============================================================================
-- FixFlow FieldOps: Helpdesk & Field Service Management System
-- Single-Shot SQL Setup Script for Supabase SQL Editor
-- Includes: Tables, Indexes, RLS Enable, 4 Policies/Table, Storage Bucket & Policies, Seed Data
-- ============================================================================

-- 0. Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. TABLES CREATION
-- ============================================================================

-- 1.1 ตารางสถานะงานซ่อม (ticket_status)
CREATE TABLE IF NOT EXISTS public.ticket_status (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  status_code TEXT UNIQUE NOT NULL,
  status_name_th TEXT NOT NULL,
  status_name_en TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 1,
  color_hex TEXT NOT NULL DEFAULT '#2563EB',
  line_notify_template TEXT NOT NULL DEFAULT '',
  description TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.2 ตารางช่างภาคสนาม (technicians)
CREATE TABLE IF NOT EXISTS public.technicians (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tech_code TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  specialty TEXT NOT NULL,
  business_unit TEXT NOT NULL,
  line_user_id TEXT DEFAULT '',
  avatar_url TEXT DEFAULT '',
  current_lat DOUBLE PRECISION NOT NULL DEFAULT 13.7563,
  current_lng DOUBLE PRECISION NOT NULL DEFAULT 100.5018,
  status TEXT NOT NULL DEFAULT 'available',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.3 ตารางใบแจ้งซ่อม (tickets)
CREATE TABLE IF NOT EXISTS public.tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_code TEXT UNIQUE NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  line_user_id TEXT DEFAULT '',
  business_type TEXT NOT NULL,
  location_name TEXT NOT NULL,
  address TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL DEFAULT 13.7563,
  longitude DOUBLE PRECISION NOT NULL DEFAULT 100.5018,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'normal',
  status_code TEXT NOT NULL DEFAULT 'NEW' REFERENCES public.ticket_status(status_code) ON UPDATE CASCADE,
  technician_id UUID REFERENCES public.technicians(id) ON DELETE SET NULL,
  scheduled_at TIMESTAMPTZ,
  photo_url TEXT DEFAULT '',
  after_photo_url TEXT DEFAULT '',
  resolution_notes TEXT DEFAULT '',
  source_channel TEXT NOT NULL DEFAULT 'LINE_LIFF',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.4 ตารางประวัติแจ้งเตือน LINE & Push Notification (notification_logs)
CREATE TABLE IF NOT EXISTS public.notification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID REFERENCES public.tickets(id) ON DELETE CASCADE,
  ticket_code TEXT NOT NULL DEFAULT '',
  channel TEXT NOT NULL,
  recipient_type TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  message_title TEXT NOT NULL,
  message_body TEXT NOT NULL,
  payload_json JSONB DEFAULT '{}'::jsonb,
  delivery_status TEXT NOT NULL DEFAULT 'sent',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast querying
CREATE INDEX IF NOT EXISTS idx_tickets_status_code ON public.tickets(status_code);
CREATE INDEX IF NOT EXISTS idx_tickets_business_type ON public.tickets(business_type);
CREATE INDEX IF NOT EXISTS idx_tickets_technician_id ON public.tickets(technician_id);
CREATE INDEX IF NOT EXISTS idx_notification_logs_ticket_id ON public.notification_logs(ticket_id);

-- ============================================================================
-- 2. ENABLE ROW LEVEL SECURITY (RLS) ON ALL TABLES
-- ============================================================================

ALTER TABLE public.ticket_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.technicians ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 3. RLS POLICIES (4 POLICIES PER TABLE: SELECT, INSERT, UPDATE, DELETE)
--    USING (true) / WITH CHECK (true) for instant testing without permission block
-- ============================================================================

-- 3.1 Policies for ticket_status
DROP POLICY IF EXISTS "ticket_status_select_all" ON public.ticket_status;
DROP POLICY IF EXISTS "ticket_status_insert_all" ON public.ticket_status;
DROP POLICY IF EXISTS "ticket_status_update_all" ON public.ticket_status;
DROP POLICY IF EXISTS "ticket_status_delete_all" ON public.ticket_status;

CREATE POLICY "ticket_status_select_all" ON public.ticket_status FOR SELECT USING (true);
CREATE POLICY "ticket_status_insert_all" ON public.ticket_status FOR INSERT WITH CHECK (true);
CREATE POLICY "ticket_status_update_all" ON public.ticket_status FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "ticket_status_delete_all" ON public.ticket_status FOR DELETE USING (true);

-- 3.2 Policies for technicians
DROP POLICY IF EXISTS "technicians_select_all" ON public.technicians;
DROP POLICY IF EXISTS "technicians_insert_all" ON public.technicians;
DROP POLICY IF EXISTS "technicians_update_all" ON public.technicians;
DROP POLICY IF EXISTS "technicians_delete_all" ON public.technicians;

CREATE POLICY "technicians_select_all" ON public.technicians FOR SELECT USING (true);
CREATE POLICY "technicians_insert_all" ON public.technicians FOR INSERT WITH CHECK (true);
CREATE POLICY "technicians_update_all" ON public.technicians FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "technicians_delete_all" ON public.technicians FOR DELETE USING (true);

-- 3.3 Policies for tickets
DROP POLICY IF EXISTS "tickets_select_all" ON public.tickets;
DROP POLICY IF EXISTS "tickets_insert_all" ON public.tickets;
DROP POLICY IF EXISTS "tickets_update_all" ON public.tickets;
DROP POLICY IF EXISTS "tickets_delete_all" ON public.tickets;

CREATE POLICY "tickets_select_all" ON public.tickets FOR SELECT USING (true);
CREATE POLICY "tickets_insert_all" ON public.tickets FOR INSERT WITH CHECK (true);
CREATE POLICY "tickets_update_all" ON public.tickets FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "tickets_delete_all" ON public.tickets FOR DELETE USING (true);

-- 3.4 Policies for notification_logs
DROP POLICY IF EXISTS "notification_logs_select_all" ON public.notification_logs;
DROP POLICY IF EXISTS "notification_logs_insert_all" ON public.notification_logs;
DROP POLICY IF EXISTS "notification_logs_update_all" ON public.notification_logs;
DROP POLICY IF EXISTS "notification_logs_delete_all" ON public.notification_logs;

CREATE POLICY "notification_logs_select_all" ON public.notification_logs FOR SELECT USING (true);
CREATE POLICY "notification_logs_insert_all" ON public.notification_logs FOR INSERT WITH CHECK (true);
CREATE POLICY "notification_logs_update_all" ON public.notification_logs FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "notification_logs_delete_all" ON public.notification_logs FOR DELETE USING (true);

-- ============================================================================
-- 4. SUPABASE STORAGE BUCKET & STORAGE RLS POLICIES
--    Public Access for viewing + Authenticated & Anon upload/update/delete
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'repair-attachments',
  'repair-attachments',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "repair_attachments_public_select" ON storage.objects;
DROP POLICY IF EXISTS "repair_attachments_auth_insert" ON storage.objects;
DROP POLICY IF EXISTS "repair_attachments_auth_update" ON storage.objects;
DROP POLICY IF EXISTS "repair_attachments_auth_delete" ON storage.objects;

-- เปิด Public Access ให้ดูรูปภาพได้ทั่วไป
CREATE POLICY "repair_attachments_public_select"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'repair-attachments');

-- อนุญาตให้ผู้ใช้ที่ Authenticated (และ Anon สำหรับทดสอบ) อัปโหลด แก้ไข ลบไฟล์ได้
CREATE POLICY "repair_attachments_auth_insert"
ON storage.objects FOR INSERT
TO authenticated, anon
WITH CHECK (bucket_id = 'repair-attachments');

CREATE POLICY "repair_attachments_auth_update"
ON storage.objects FOR UPDATE
TO authenticated, anon
USING (bucket_id = 'repair-attachments')
WITH CHECK (bucket_id = 'repair-attachments');

CREATE POLICY "repair_attachments_auth_delete"
ON storage.objects FOR DELETE
TO authenticated, anon
USING (bucket_id = 'repair-attachments');

-- ============================================================================
-- 5. SAMPLE SEED DATA
-- ============================================================================

INSERT INTO public.ticket_status (status_code, status_name_th, status_name_en, sort_order, color_hex, line_notify_template, description)
VALUES
  ('NEW', 'รับเรื่องแจ้งซ่อม', 'New Ticket', 1, '#2563EB', 'ระบบได้รับแจ้งซ่อมเลขที่ {{ticket_code}} แล้ว กำลังจัดสรรช่างผู้เชี่ยวชาญให้ท่าน', 'รายการแจ้งซ่อมใหม่จาก LINE LIFF หรือ Call Center'),
  ('ASSIGNED', 'มอบหมายช่างแล้ว', 'Assigned', 2, '#7C3AED', 'มอบหมายงาน {{ticket_code}} ให้ช่าง {{tech_name}} เรียบร้อย นัดหมายเวลา {{scheduled_at}}', 'จ่ายงานให้ช่างภาคสนามแล้ว รอการยืนยันเดินทาง'),
  ('TRAVELING', 'ช่างกำลังเดินทาง', 'En Route', 3, '#D97706', 'ช่าง {{tech_name}} กำลังเดินทางไปยัง {{location_name}} คาดว่าจะถึงภายใน 20 นาที', 'ช่างกำลังนำทาง GPS ไปยังจุดนัดหมาย'),
  ('IN_PROGRESS', 'กำลังดำเนินการซ่อม', 'In Progress', 4, '#EA580C', 'ช่าง {{tech_name}} เข้าหน้างานและเริ่มดำเนินการซ่อม {{ticket_code}} แล้ว', 'กำลังตรวจเช็คและแก้ไขหน้างาน'),
  ('WAITING_PARTS', 'รออะไหล่ / นัดซ้ำ', 'Waiting Parts', 5, '#DC2626', 'งานซ่อม {{ticket_code}} อยู่ระหว่างเบิกอะไหล่เฉพาะทาง ทีมงานจะแจ้งวันเข้าซ่อมอีกครั้ง', 'รอสั่งอะไหล่จากคลังหรือผู้ผลิต'),
  ('COMPLETED', 'ซ่อมเสร็จสิ้น', 'Completed', 6, '#16A34A', 'งานซ่อม {{ticket_code}} เสร็จสมบูรณ์แล้ว ขอบคุณที่ใช้บริการครับ', 'ปิดงานซ่อมพร้อมแนบรูปหลังซ่อมเรียบร้อย')
ON CONFLICT (status_code) DO NOTHING;

INSERT INTO public.technicians (id, tech_code, full_name, phone, specialty, business_unit, line_user_id, avatar_url, current_lat, current_lng, status)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'TECH-01', 'สมชาย วงศ์วิวัฒน์', '081-452-8891', 'ระบบปรับอากาศ & ไฟฟ้ากำลัง', 'นิติบุคคลอาคารชุด', 'U_LINE_TECH_01', '/src/assets/images/tech_avatar_somchai_1796177614083.jpg', 13.7367, 100.5608, 'busy'),
  ('11111111-1111-4111-8111-111111111102', 'TECH-02', 'ณัฐพงษ์ ศรีสวัสดิ์', '089-771-3042', 'เครื่องจักรโรงงาน & PLC / ปั๊มลม', 'บริการซ่อมบำรุงโรงงาน', 'U_LINE_TECH_02', '/src/assets/images/tech_avatar_nattapong_1796177614696.jpg', 13.6682, 100.6054, 'available'),
  ('11111111-1111-4111-8111-111111111103', 'TECH-03', 'วิชัย เจริญสุข', '086-904-1125', 'เครื่องใช้ไฟฟ้าอินเวอร์เตอร์ & ประปา', 'ศูนย์บริการเครื่องใช้ไฟฟ้า', 'U_LINE_TECH_03', '/src/assets/images/tech_avatar_wichai_1796177614415.jpg', 13.7649, 100.5383, 'available')
ON CONFLICT (tech_code) DO NOTHING;

INSERT INTO public.tickets (id, ticket_code, customer_name, customer_phone, line_user_id, business_type, location_name, address, latitude, longitude, title, description, priority, status_code, technician_id, scheduled_at, photo_url, after_photo_url, resolution_notes, source_channel)
VALUES
  (
    '22222222-2222-4222-8222-222222222201',
    'TK-2026-001',
    'คุณพิมพ์ชนก อรุณรุ่ง (ห้อง 1804)',
    '082-331-9400',
    'U_CUST_PIMCHANOK',
    'นิติบุคคลอาคารชุด',
    'เดอะ ลิฟวิ่ง อโศก คอนโดมิเนียม',
    '128 สุขุมวิท 21 แขวงคลองเตยเหนือ เขตวัฒนา กรุงเทพฯ',
    13.7422,
    100.5625,
    'คอยล์ร้อนแอร์มีเสียงดังและน้ำหยดระเบียง',
    'ลูกบ้านแจ้งผ่าน LINE LIFF พบน้ำหยดจากท่อน้ำทิ้งแอร์ลงระเบียงชั้นล่าง และคอมเพรสเซอร์เสียงดังผิดปกติ',
    'urgent',
    'IN_PROGRESS',
    '11111111-1111-4111-8111-111111111101',
    NOW() + INTERVAL '45 minutes',
    '/src/assets/images/repair_ac_condenser_1796177615872.jpg',
    '',
    'กำลังตรวจเช็คท่อน้ำทิ้งและแรงดันน้ำยา R32',
    'LINE_LIFF'
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    'TK-2026-002',
    'บจก. สยามพรีซิชั่น พาร์ทส (คุณธนากร)',
    '081-998-2210',
    'U_CUST_SIAMPRECISION',
    'บริการซ่อมบำรุงโรงงาน',
    'นิคมอุตสาหกรรมบางปู โซน C',
    '455 หมู่ 4 ถ.สุขุมวิท ต.แพรกษา อ.เมือง จ.สมุทรปราการ',
    13.5535,
    100.6435,
    'ปั๊มลมสกรูไลน์ผลิต 2 แจ้งเตือน Overheat',
    'หน้าจอคอนโทรลเลอร์ขึ้น Error E-04 อุณหภูมิน้ำมันเกิน 105°C ต้องเข้าตรวจสอบเร่งด่วนก่อนไลน์ผลิตหยุด',
    'urgent',
    'ASSIGNED',
    '11111111-1111-4111-8111-111111111102',
    NOW() + INTERVAL '2 hours',
    '',
    '',
    '',
    'LINE_LIFF'
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    'TK-2026-003',
    'คุณศิริพร รัตนมณี',
    '087-512-6674',
    'U_CUST_SIRIPORN',
    'ศูนย์บริการเครื่องใช้ไฟฟ้า',
    'หมู่บ้านกลางเมือง ลาดพร้าว-เสนา',
    '89/14 ซอยเสนานิคม 1 เขตจตุจักร กรุงเทพฯ',
    13.8295,
    100.5831,
    'เครื่องซักผ้าฝาหน้าขึ้นโค้ด OE ไม่ระบายน้ำ',
    'ซักผ้าค้างกลางโปรแกรม หน้าจอแสดงโค้ด OE ระบายน้ำไม่ได้ ต้องการช่างเข้าเช็คในประกัน',
    'normal',
    'TRAVELING',
    '11111111-1111-4111-8111-111111111103',
    NOW() + INTERVAL '30 minutes',
    '',
    '',
    '',
    'LINE_LIFF'
  ),
  (
    '22222222-2222-4222-8222-222222222204',
    'TK-2026-004',
    'นิติบุคคล อาคารชุด พาร์ค พญาไท',
    '02-644-8900',
    'U_CUST_PARKPHYATHAI',
    'นิติบุคคลอาคารชุด',
    'พาร์ค พญาไท เรสซิเดนซ์',
    '33 ถ.พญาไท แขวงทุ่งพญาไท เขตราชเทวี กรุงเทพฯ',
    13.7574,
    100.5338,
    'ระบบไฟส่องสว่างโถงลิฟต์ชั้น 12 ติดๆ ดับๆ',
    'แผงควบคุมไฟโถงลิฟต์ Tower B มีอาการกะพริบ ตรวจเบื้องต้นสงสัยเบรกเกอร์หลวม',
    'normal',
    'NEW',
    NULL,
    NOW() + INTERVAL '4 hours',
    '',
    '',
    '',
    'WEB_PORTAL'
  ),
  (
    '22222222-2222-4222-8222-222222222205',
    'TK-2026-005',
    'คุณกิตติชัย มั่นคง',
    '090-112-4588',
    'U_CUST_KITTICHAI',
    'ศูนย์บริการเครื่องใช้ไฟฟ้า',
    'อาคารชุด ลุมพินี เพลส พระราม 9',
    '112 ถ.พระราม 9 เขตห้วยขวาง กรุงเทพฯ',
    13.7544,
    100.5681,
    'ตู้เย็น Inverter ช่องแช่แข็งไม่เย็น',
    'ช่องด้านบนยังพอเย็นเล็กน้อยแต่ช่องฟรีซน้ำแข็งละลายหมด ใช้งานมา 2 ปี',
    'low',
    'COMPLETED',
    '11111111-1111-4111-8111-111111111103',
    NOW() - INTERVAL '3 hours',
    '',
    '',
    'เปลี่ยนพัดลมระบายความร้อนช่องฟรีซและล้างระบบท่อระบายน้ำแข็ง ทดสอบอุณหภูมิ -18°C ปกติ',
    'LINE_LIFF'
  )
ON CONFLICT (ticket_code) DO NOTHING;

INSERT INTO public.notification_logs (ticket_id, ticket_code, channel, recipient_type, recipient_name, message_title, message_body, payload_json, delivery_status)
VALUES
  (
    '22222222-2222-4222-8222-222222222201',
    'TK-2026-001',
    'LINE_OA',
    'customer',
    'คุณพิมพ์ชนก อรุณรุ่ง',
    'อัปเดตสถานะงานซ่อม TK-2026-001',
    'ช่างสมชาย วงศ์วิวัฒน์ เข้าหน้างานและเริ่มดำเนินการซ่อม TK-2026-001 แล้ว',
    '{"type": "flex", "ticket_code": "TK-2026-001", "status": "IN_PROGRESS"}'::jsonb,
    'sent'
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    'TK-2026-002',
    'APP_PUSH',
    'technician',
    'ณัฐพงษ์ ศรีสวัสดิ์',
    'เตือนเวลานัดหมายงานเร่งด่วน TK-2026-002',
    'นัดเข้าตรวจเช็คปั๊มลม นิคมอุตสาหกรรมบางปู โซน C ภายใน 2 ชั่วโมง',
    '{"type": "push", "priority": "urgent", "ticket_code": "TK-2026-002"}'::jsonb,
    'sent'
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    'TK-2026-003',
    'LINE_OA',
    'customer',
    'คุณศิริพร รัตนมณี',
    'ช่างกำลังเดินทาง — TK-2026-003',
    'ช่างวิชัย เจริญสุข กำลังเดินทางไปยัง หมู่บ้านกลางเมือง ลาดพร้าว-เสนา คาดว่าจะถึงภายใน 20 นาที',
    '{"type": "flex", "ticket_code": "TK-2026-003", "status": "TRAVELING"}'::jsonb,
    'sent'
  );
