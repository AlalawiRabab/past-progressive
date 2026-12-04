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
  | 'slides'
  | 'impact'
  | 'hidden'

export interface PresentationSlide {
  id: string
  title: string
  url: string
  mimeType?: string | null
}

export async function setPresentationMode(
  sessionId: string,
  mode: PresentationMode,
  payload: Record<string, unknown> = {},
) {
  const supabase = getSupabase()
  const current = await fetchPresentationState(sessionId)
  const merged = {
    ...((current?.payload as Record<string, unknown> | null) ?? {}),
    ...payload,
  }
  const { data, error } = await supabase
    .from('presentation_states')
    .upsert(
      {
        session_id: sessionId,
        mode,
        payload: merged,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'session_id' },
    )
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function patchPresentationPayload(
  sessionId: string,
  patch: Record<string, unknown>,
  mode?: PresentationMode,
) {
  const current = await fetchPresentationState(sessionId)
  return setPresentationMode(
    sessionId,
    mode ?? ((current?.mode as PresentationMode | undefined) ?? 'lesson'),
    patch,
  )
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
