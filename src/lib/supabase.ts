import {createClient, type SupabaseClient} from '@supabase/supabase-js';

/**
 * Supabase client for the browser. The URL and the publishable (anon) key are
 * safe to ship to the browser: Row Level Security decides what each user can
 * read or write. Never put the service_role / secret key in a VITE_ variable.
 *
 * Returns null when the env vars are not set, so the app keeps running on its
 * local demo data until Supabase is connected.
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;

export const isSupabaseConfigured = supabase !== null;
