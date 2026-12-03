import { getSupabase } from '../lib/supabase'
import type { TeamKey } from '../lib/teams'

export async function adjustTeamScore(input: {
  sessionId: string
  teamKey: TeamKey
  delta: number
  reason: string
  idempotencyKey?: string
}) {
  const supabase = getSupabase()
  const key = input.idempotencyKey ?? crypto.randomUUID()

  const { error: txError } = await supabase.from('score_transactions').insert({
    session_id: input.sessionId,
    team_key: input.teamKey,
    delta: input.delta,
    reason: input.reason,
    idempotency_key: key,
  })
  if (txError) throw txError

  const { data: team, error: teamError } = await supabase
    .from('teams')
    .select('id, score')
    .eq('session_id', input.sessionId)
    .eq('team_key', input.teamKey)
    .single()
  if (teamError) throw teamError

  const next = Number(team.score ?? 0) + input.delta
  const { error: updateError } = await supabase
    .from('teams')
    .update({ score: next, updated_at: new Date().toISOString() })
    .eq('id', team.id)
  if (updateError) throw updateError

  return next
}

export async function fetchLeaderboard(sessionId: string) {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('teams')
    .select('team_key, name, score, mission_status')
    .eq('session_id', sessionId)
    .order('score', { ascending: false })
  if (error) throw error
  return data ?? []
}
