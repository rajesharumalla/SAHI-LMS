import type { SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const isSupabaseConfigured = Boolean(url && anonKey && import.meta.env.VITE_USE_MOCK_API !== 'true');
export let supabase: SupabaseClient | null = null;

/** The online database client is only downloaded where a database is set up. */
export async function connectSupabase(): Promise<void> {
  if (supabase || !isSupabaseConfigured || !url || !anonKey) return;
  const { createClient } = await import('@supabase/supabase-js');
  supabase = createClient(url, anonKey, {
    auth: {
      storageKey: 'sahilms-demo-workspace',
      detectSessionInUrl: false,
    },
  });
}
