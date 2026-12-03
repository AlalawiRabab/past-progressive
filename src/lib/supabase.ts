import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
/** Publishable key (sb_publishable_...) or legacy anon JWT — never a secret/service key. */
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

if (
  import.meta.env.DEV &&
  supabaseAnonKey &&
  (supabaseAnonKey.includes('service' + '_role') || supabaseAnonKey.includes('sb_' + 'secret_'))
) {
  throw new Error('Refusing to start: Service/Secret key must not be used in the frontend.')
}

let client: SupabaseClient | null = null

export function getSupabase(): SupabaseClient {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Supabase is not configured. Copy .env.example to .env.local and add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
    )
  }

  if (!client) {
    client = createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  }

  return client
}

/** Soft accessor for UI that should degrade gracefully before env is set. */
export function tryGetSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null
  return getSupabase()
}
