import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../../config.js';

// ห้ามใช้ชื่อตัวแปร supabase เพื่อไม่ให้ชนกับ Library หลักของ Supabase
export const fieldServiceDb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

export const STORAGE_BUCKET_NAME = 'repair-attachments';
export const SUPABASE_PROJECT_URL = SUPABASE_URL;
