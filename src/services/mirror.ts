import { getSupabase } from '../lib/supabase'
import type { TeamKey } from '../lib/teams'

export interface MirrorBoardItem {
  id: string
  text: string
  updatedAt: string
  authorName?: string | null
}

export interface TeamLiveState {
  teamKey: TeamKey
  teamId: string
  name: string
  missionStatus: string
  score: number
  onlineCount: number
  memberNames: string[]
  submission?: {
    content: Record<string, unknown>
    status: string
    is_shared_public: boolean
    updated_at: string
  } | null
  signal?: {
    id: string
    signal_type: string
    created_at: string
    teacher_response: string | null
  } | null
  completedAt?: string | null
  boardItemCount: number
  boardItems: MirrorBoardItem[]
  lastBoardUpdateAt?: string | null
  whiteboardLocked: boolean
}

export async function fetchLiveTeamStates(sessionId: string): Promise<TeamLiveState[]> {
  const supabase = getSupabase()
  const [
    teamsRes,
    participantsRes,
    submissionsRes,
    signalsRes,
    completionsRes,
    itemsRes,
    boardsRes,
  ] = await Promise.all([
    supabase.from('teams').select('*').eq('session_id', sessionId).order('sort_order'),
    supabase
      .from('session_participants')
      .select('id, team_id, is_online, role, display_name')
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
      .select('id, team_id, status, content, updated_at, author_id')
      .eq('session_id', sessionId)
      .eq('status', 'active')
      .order('updated_at', { ascending: false }),
    supabase.from('whiteboards').select('id').eq('session_id', sessionId).maybeSingle(),
  ])

  if (teamsRes.error) throw teamsRes.error

  const authorNames = new Map(
    (participantsRes.data ?? []).map((p) => [p.id as string, p.display_name as string]),
  )
  const whiteboardId = boardsRes.data?.id as string | undefined
  let sectionRows: Array<{ team_id: string; is_locked: boolean; is_frozen?: boolean }> = []
  if (whiteboardId) {
    const sectionsRes = await supabase
      .from('whiteboard_sections')
      .select('team_id, is_locked')
      .eq('whiteboard_id', whiteboardId)
    sectionRows = (sectionsRes.data ?? []).map((row) => ({
      team_id: row.team_id as string,
      is_locked: Boolean(row.is_locked),
      is_frozen: false,
    }))
  }

  return (teamsRes.data ?? []).map((team) => {
    const teamKey = team.team_key as TeamKey
    const members = (participantsRes.data ?? []).filter((p) => p.team_id === team.id)
    const onlineCount = members.filter((p) => p.is_online).length
    const submission =
      (submissionsRes.data ?? []).find((row) => row.team_key === teamKey) ?? null
    const signal = (signalsRes.data ?? []).find((row) => row.team_key === teamKey) ?? null
    const completion =
      (completionsRes.data ?? []).find((row) => row.team_key === teamKey) ?? null
    const teamItems = (itemsRes.data ?? []).filter((row) => row.team_id === team.id)
    const boardItems: MirrorBoardItem[] = teamItems.slice(0, 12).map((row) => {
      const content = (row.content ?? {}) as { text?: string }
      return {
        id: row.id as string,
        text: String(content.text ?? ''),
        updatedAt: row.updated_at as string,
        authorName: row.author_id ? authorNames.get(row.author_id as string) ?? null : null,
      }
    })
    const section = sectionRows.find((row) => row.team_id === team.id)

    return {
      teamKey,
      teamId: team.id as string,
      name: team.name as string,
      missionStatus: team.mission_status as string,
      score: Number(team.score ?? 0),
      onlineCount,
      memberNames: members.map((m) => m.display_name as string),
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
            id: signal.id as string,
            signal_type: signal.signal_type as string,
            created_at: signal.created_at as string,
            teacher_response: (signal.teacher_response as string | null) ?? null,
          }
        : null,
      completedAt: (completion?.completed_at as string | null) ?? null,
      boardItemCount: teamItems.length,
      boardItems,
      lastBoardUpdateAt: boardItems[0]?.updatedAt ?? null,
      whiteboardLocked: Boolean(section?.is_locked || section?.is_frozen),
    }
  })
}
