import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let clientInstance: SupabaseClient | null = null;
let initPromise: Promise<SupabaseClient | null> | null = null;
let resolvedConfig = {
  url: '',
  anonKey: ''
};

function getEnvSupabaseConfig(): { url: string; anonKey: string } {
  const env = (import.meta as any).env || {};
  const url = String(env.NEXT_PUBLIC_SUPABASE_URL || env.VITE_SUPABASE_URL || '').trim();
  const anonKey = String(env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || '').trim();
  return { url, anonKey };
}

export async function initSupabase(): Promise<SupabaseClient | null> {
  if (clientInstance) return clientInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    let { url, anonKey } = getEnvSupabaseConfig();

    // Runtime fallback via Express /api/config (e.g. when configured in AI Studio Secrets at runtime)
    if (!url || !anonKey) {
      try {
        const res = await fetch('/api/config');
        if (res.ok) {
          const data = await res.json();
          if (data?.supabaseUrl && data?.supabaseAnonKey) {
            url = String(data.supabaseUrl).trim();
            anonKey = String(data.supabaseAnonKey).trim();
          }
        }
      } catch {
        // Static deployment or /api/config unavailable
      }
    }

    if (!url || !anonKey) {
      resolvedConfig = { url: '', anonKey: '' };
      return null;
    }

    resolvedConfig = { url, anonKey };
    clientInstance = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
    return clientInstance;
  })();

  return initPromise;
}

export function getSupabaseClient(): SupabaseClient | null {
  return clientInstance;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(resolvedConfig.url && resolvedConfig.anonKey && clientInstance);
}
