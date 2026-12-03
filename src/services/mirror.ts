import { getSupabase } from '../lib/supabase'
import type { TeamKey } from '../lib/teams'

export interface TeamLiveState {
  teamKey: TeamKey
  teamId: string
  name: string
  missionStatus: string
  score: number
  onlineCount: number
  submission?: {
    content: Record<string, unknown>
    status: string
    is_shared_public: boolean
    updated_at: string
  } | null
  signal?: { signal_type: string; created_at: string; teacher_response: string | null } | null
  completedAt?: string | null
  boardItemCount: number
}

export async function fetchLiveTeamStates(sessionId: string): Promise<TeamLiveState[]> {
  const supabase = getSupabase()
  const [teamsRes, participantsRes, submissionsRes, signalsRes, completionsRes, itemsRes] =
    await Promise.all([
      supabase.from('teams').select('*').eq('session_id', sessionId).order('sort_order'),
      supabase
        .from('session_participants')
        .select('id, team_id, is_online, role')
        .eq('session_id', sessionId)
        .eq('role', 'student'),
      supabase
        .from('team_submissions')
        .select('*')
        .eq('session_id', sessionId)
        .order('updated_at', { ascending: false }),
      supabase
        .from('team_signals')
        .select('*')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: false }),
      supabase
        .from('mission_completion_events')
        .select('*')
        .eq('session_id', sessionId)
        .order('completed_at', { ascending: false }),
      supabase
        .from('whiteboard_items')
        .select('team_id, status')
        .eq('session_id', sessionId)
        .eq('status', 'active'),
    ])

  if (teamsRes.error) throw teamsRes.error

  return (teamsRes.data ?? []).map((team) => {
    const teamKey = team.team_key as TeamKey
    const onlineCount = (participantsRes.data ?? []).filter(
      (p) => p.team_id === team.id && p.is_online,
    ).length
    const submission =
      (submissionsRes.data ?? []).find((row) => row.team_key === teamKey) ?? null
    const signal = (signalsRes.data ?? []).find((row) => row.team_key === teamKey) ?? null
    const completion =
      (completionsRes.data ?? []).find((row) => row.team_key === teamKey) ?? null
    const boardItemCount = (itemsRes.data ?? []).filter((row) => row.team_id === team.id).length

    return {
      teamKey,
      teamId: team.id as string,
      name: team.name as string,
      missionStatus: team.mission_status as string,
      score: Number(team.score ?? 0),
      onlineCount,
      submission: submission
        ? {
            content: (submission.content ?? {}) as Record<string, unknown>,
            status: submission.status as string,
            is_shared_public: Boolean(submission.is_shared_public),
            updated_at: submission.updated_at as string,
          }
        : null,
      signal: signal
        ? {
            signal_type: signal.signal_type as string,
            created_at: signal.created_at as string,
            teacher_response: (signal.teacher_response as string | null) ?? null,
          }
        : null,
      completedAt: (completion?.completed_at as string | null) ?? null,
      boardItemCount,
    }
  })
}
