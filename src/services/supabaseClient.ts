import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const isSupabaseConfigured = Boolean(url && anonKey && import.meta.env.VITE_USE_MOCK_API !== 'true');
export const supabase = isSupabaseConfigured && url && anonKey
  ? createClient(url, anonKey, {
    auth: {
      storageKey: 'sahilms-demo-workspace',
      detectSessionInUrl: false,
    },
  })
  : null;
