/**
 * Supabase client placeholder.
 *
 * The app currently runs fully on the mock service layer in `src/services`.
 * When the backend is ready:
 *   1. `npm install @supabase/supabase-js`
 *   2. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to `.env.local`
 *   3. Uncomment the initialisation below and swap the mock calls inside
 *      each service file for the documented Supabase queries.
 */
import type { MockTableRows } from './mockDb';

export const supabaseConfig = {
  url: import.meta.env.VITE_SUPABASE_URL as string | undefined,
  anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined,
};

export const isSupabaseConfigured = Boolean(supabaseConfig.url && supabaseConfig.anonKey);

/*
import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(supabaseConfig.url!, supabaseConfig.anonKey!, {
  auth: { persistSession: true, autoRefreshToken: true },
});
*/

/** Typed placeholder so editors can autocomplete against the future schema. */
export type SupabaseDatabase = MockTableRows;

/**
 * Example future usage:
 *
 *   const { data, error } = await supabase
 *     .from('students')
 *     .select('*')
 *     .order('name');
 *
 * The mock service functions already return `Promise`-based results with
 * the same shapes as these tables, so UI components won't need to change.
 */
export const supabase = null as unknown as {
  from: (table: keyof SupabaseDatabase) => unknown;
};
