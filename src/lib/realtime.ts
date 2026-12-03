import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'

/**
 * Create a uniquely named Realtime channel.
 * Reusing the same topic while a prior channel is still subscribed (React StrictMode
 * or effect re-runs) causes: "cannot add postgres_changes callbacks after subscribe()".
 */
export function createUniqueChannel(supabase: SupabaseClient, prefix: string): RealtimeChannel {
  const suffix =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  return supabase.channel(`${prefix}:${suffix}`)
}

export async function safeRemoveChannel(
  supabase: SupabaseClient,
  channel: RealtimeChannel | null | undefined,
) {
  if (!channel) return
  try {
    await supabase.removeChannel(channel)
  } catch {
    /* channel may already be closed */
  }
}
