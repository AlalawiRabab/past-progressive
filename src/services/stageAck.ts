import { getSupabase, tryGetSupabase } from '../lib/supabase'

export interface StageAckRow {
  id: string
  display_name: string
  team_id: string | null
  is_online: boolean
  confirmed_stage: string | null
  confirmed_stage_revision: number | null
  confirmed_at: string | null
  confirmed_activity: string | null
  last_seen_at: string
}

/** Student device confirms it rendered the shared stage. Requires APPLY_009 columns. */
export async function acknowledgeStage(input: {
  participantId: string
  stage: string
  stageRevision: number
  activity?: string
}) {
  const supabase = tryGetSupabase()
  if (!supabase) return { ok: false as const, reason: 'no-supabase' }
  const { error } = await supabase
    .from('session_participants')
    .update({
      confirmed_stage: input.stage,
      confirmed_stage_revision: input.stageRevision,
      confirmed_activity: input.activity ?? input.stage,
      confirmed_at: new Date().toISOString(),
      last_seen_at: new Date().toISOString(),
      is_online: true,
    })
    .eq('id', input.participantId)
  if (error) {
    // Columns missing until APPLY_009 — degrade quietly.
    if (/confirmed_stage|schema cache|column/i.test(error.message)) {
      await supabase
        .from('session_participants')
        .update({ last_seen_at: new Date().toISOString(), is_online: true })
        .eq('id', input.participantId)
      return { ok: false as const, reason: 'needs-009' as const }
    }
    return { ok: false as const, reason: error.message }
  }
  return { ok: true as const }
}

export async function fetchStageAcknowledgements(sessionId: string): Promise<StageAckRow[]> {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('session_participants')
    .select(
      'id, display_name, team_id, is_online, confirmed_stage, confirmed_stage_revision, confirmed_at, confirmed_activity, last_seen_at',
    )
    .eq('session_id', sessionId)
    .eq('role', 'student')
    .order('display_name')
  if (error) {
    if (/confirmed_stage|schema cache|column/i.test(error.message)) {
      const fallback = await supabase
        .from('session_participants')
        .select('id, display_name, team_id, is_online, last_seen_at')
        .eq('session_id', sessionId)
        .eq('role', 'student')
        .order('display_name')
      if (fallback.error) throw fallback.error
      return (fallback.data ?? []).map((row) => ({
        id: row.id as string,
        display_name: row.display_name as string,
        team_id: (row.team_id as string | null) ?? null,
        is_online: Boolean(row.is_online),
        confirmed_stage: null,
        confirmed_stage_revision: null,
        confirmed_at: null,
        confirmed_activity: null,
        last_seen_at: row.last_seen_at as string,
      }))
    }
    throw error
  }
  return (data ?? []) as StageAckRow[]
}
