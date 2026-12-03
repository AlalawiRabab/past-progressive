import { getSupabase } from '../lib/supabase'

export type PresentationMode =
  | 'lesson'
  | 'rooms'
  | 'leaderboard'
  | 'qr'
  | 'mystery'
  | 'whiteboard'
  | 'progress'
  | 'awards'

export async function setPresentationMode(sessionId: string, mode: PresentationMode, payload: Record<string, unknown> = {}) {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('presentation_states')
    .upsert(
      {
        session_id: sessionId,
        mode,
        payload,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'session_id' },
    )
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function fetchPresentationState(sessionId: string) {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('presentation_states')
    .select('*')
    .eq('session_id', sessionId)
    .maybeSingle()
  if (error) throw error
  return data
}
