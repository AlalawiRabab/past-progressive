import { getSupabase } from '../lib/supabase'
import type { LessonStageId, SessionStatus } from '../lib/lesson'
import type { TeamKey } from '../lib/teams'
import type { LocalParticipant, LocalSessionSnapshot } from '../store/sessionStore'

export async function restoreStudentMembership(userId: string): Promise<{
  session: LocalSessionSnapshot
  participant: LocalParticipant
} | null> {
  const supabase = getSupabase()
  const { data: row, error } = await supabase
    .from('session_participants')
    .select('id, display_name, role, team_id, session_id')
    .eq('user_id', userId)
    .eq('role', 'student')
    .order('joined_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error || !row?.session_id) return null

  const { data: sessionRow, error: sessionError } = await supabase
    .from('lesson_sessions')
    .select('id, join_code, title, status, pace_mode, current_stage')
    .eq('id', row.session_id)
    .maybeSingle()

  if (sessionError || !sessionRow) return null

  let teamKey: TeamKey | undefined
  if (row.team_id) {
    const { data: team } = await supabase
      .from('teams')
      .select('team_key')
      .eq('id', row.team_id)
      .maybeSingle()
    teamKey = team?.team_key as TeamKey | undefined
  }

  return {
    session: {
      id: sessionRow.id as string,
      joinCode: sessionRow.join_code as string,
      title: sessionRow.title as string,
      status: sessionRow.status as SessionStatus,
      paceMode: sessionRow.pace_mode as LocalSessionSnapshot['paceMode'],
      currentStage: sessionRow.current_stage as LessonStageId,
    },
    participant: {
      id: row.id as string,
      displayName: row.display_name as string,
      role: 'student',
      teamKey,
    },
  }
}

export async function ensureAnonymousStudentAuth(displayName: string) {
  const supabase = getSupabase()
  const { data: existing } = await supabase.auth.getSession()
  if (existing.session?.user) {
    return existing.session.user.id
  }
  const { data: authData, error: anonError } = await supabase.auth.signInAnonymously({
    options: {
      data: {
        role: 'student',
        display_name: displayName.trim(),
      },
    },
  })
  if (anonError) throw anonError
  const userId = authData.user?.id
  if (!userId) throw new Error('Could not create anonymous student session.')
  return userId
}
