import { getSupabase } from '../lib/supabase'
import type { TeamKey } from '../lib/teams'
import { TEAM_THEMES } from '../lib/teams'
import { adjustTeamScore } from './scoring'

const CLUE_BY_TEAM: Record<TeamKey, string> = {
  time_detectives: 'The Clock',
  secret_agents: 'The Location Card',
  mystery_hunters: 'The Secret Map',
  code_breakers: 'The Golden Key',
}

export async function approveTeamMission(input: {
  sessionId: string
  teamKey: TeamKey
  awardPoints?: number
}) {
  const supabase = getSupabase()

  const { error: teamError } = await supabase
    .from('teams')
    .update({ mission_status: 'approved', updated_at: new Date().toISOString() })
    .eq('session_id', input.sessionId)
    .eq('team_key', input.teamKey)
  if (teamError) throw teamError

  const { error: submissionError } = await supabase
    .from('team_submissions')
    .update({ status: 'approved', is_shared_public: true, updated_at: new Date().toISOString() })
    .eq('session_id', input.sessionId)
    .eq('team_key', input.teamKey)
    .eq('status', 'submitted')
  if (submissionError) throw submissionError

  const clueKey = CLUE_BY_TEAM[input.teamKey]
  const { error: clueError } = await supabase.from('unlocked_clues').upsert(
    {
      session_id: input.sessionId,
      team_key: input.teamKey,
      clue_key: clueKey,
      unlocked_at: new Date().toISOString(),
    },
    { onConflict: 'session_id,clue_key' },
  )
  if (clueError) throw clueError

  if (input.awardPoints && input.awardPoints !== 0) {
    await adjustTeamScore({
      sessionId: input.sessionId,
      teamKey: input.teamKey,
      delta: input.awardPoints,
      reason: `Mission approved: ${TEAM_THEMES[input.teamKey].mission}`,
      idempotencyKey: `${input.sessionId}:${input.teamKey}:approve:${clueKey}`,
    })
  }

  await supabase.from('notifications').insert({
    session_id: input.sessionId,
    event_type: 'clue_unlocked',
    team_key: input.teamKey,
    payload: { clue: clueKey },
  })

  return { clueKey }
}

export async function requestRevision(input: {
  sessionId: string
  teamKey: TeamKey
  feedback: string
}) {
  const supabase = getSupabase()
  const { error } = await supabase
    .from('teams')
    .update({ mission_status: 'revision_required', updated_at: new Date().toISOString() })
    .eq('session_id', input.sessionId)
    .eq('team_key', input.teamKey)
  if (error) throw error

  await supabase.from('notifications').insert({
    session_id: input.sessionId,
    event_type: 'revision_required',
    team_key: input.teamKey,
    payload: { feedback: input.feedback },
  })
}

export async function fetchUnlockedClues(sessionId: string) {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('unlocked_clues')
    .select('*')
    .eq('session_id', sessionId)
  if (error) throw error
  return data ?? []
}

export async function respondToSignal(input: {
  signalId: string
  response: string
}) {
  const supabase = getSupabase()
  const { error } = await supabase
    .from('team_signals')
    .update({
      teacher_response: input.response,
      responded_at: new Date().toISOString(),
    })
    .eq('id', input.signalId)
  if (error) throw error
}
