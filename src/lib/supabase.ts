import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const explicitDemoFlag = import.meta.env.VITE_ENABLE_DEMO_MODE as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('http') &&
    supabaseAnonKey.length > 20
);

/**
 * Demo Mode is automatically allowed when Supabase env vars are absent,
 * or when explicitly enabled via VITE_ENABLE_DEMO_MODE=true.
 */
export const isDemoModeAllowed = explicitDemoFlag === 'true' || !isSupabaseConfigured;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

export const runtimeConfig = {
  appName: (import.meta.env.VITE_APP_NAME as string) || 'VahanaSetu',
  defaultCity: (import.meta.env.VITE_DEFAULT_CITY as string) || 'Shivamogga',
  hasLiveSupabase: isSupabaseConfigured,
  isDemoModeAllowed,
  hasLiveGoogleMaps: Boolean((import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string)?.trim()),
  hasLiveHfAi: Boolean((import.meta.env.VITE_HF_API_ENDPOINT as string)?.trim()),
  hasLiveOcr: Boolean((import.meta.env.VITE_OCR_API_ENDPOINT as string)?.trim()),
};
