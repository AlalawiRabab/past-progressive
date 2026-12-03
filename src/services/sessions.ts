import { DEFAULT_LESSON_STAGES, DEFAULT_SCHOOL_META, type SessionStatus } from '../lib/lesson'
import { TEAM_ORDER, TEAM_THEMES } from '../lib/teams'
import { getSupabase } from '../lib/supabase'

export interface LessonSessionRow {
  id: string
  teacher_id: string
  join_code: string
  title: string
  status: SessionStatus
  pace_mode: 'teacher_paced' | 'student_paced'
  current_stage: string
  duration_minutes: number
  settings: Record<string, unknown>
  created_at: string
  updated_at: string
}

function randomJoinCode(length = 6) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < length; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)]
  }
  return code
}

export async function createLessonSession(input: {
  title: string
  durationMinutes: number
}): Promise<LessonSessionRow> {
  const supabase = getSupabase()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()
  if (userError) throw userError
  if (!user) throw new Error('Teacher must be signed in.')

  const joinCode = randomJoinCode()

  const { data: session, error } = await supabase
    .from('lesson_sessions')
    .insert({
      teacher_id: user.id,
      join_code: joinCode,
      title: input.title,
      status: 'waiting',
      pace_mode: 'teacher_paced',
      current_stage: 'secret_mission',
      duration_minutes: input.durationMinutes,
      settings: {
        school: DEFAULT_SCHOOL_META,
        stages: DEFAULT_LESSON_STAGES,
        masteryThreshold: DEFAULT_SCHOOL_META.masteryThreshold,
        evaluation: {
          teacherOnlyMode: true,
          teacherWeight: 80,
          observerWeight: 20,
        },
      },
    })
    .select('*')
    .single()

  if (error) throw error

  const teamRows = TEAM_ORDER.map((teamKey, index) => ({
    session_id: session.id as string,
    team_key: teamKey,
    name: TEAM_THEMES[teamKey].name,
    sort_order: index + 1,
  }))

  const { error: teamsError } = await supabase.from('teams').insert(teamRows)
  if (teamsError) throw teamsError

  const { error: whiteboardError } = await supabase.from('whiteboards').insert({
    session_id: session.id,
    title: 'Detective Investigation Board',
  })
  if (whiteboardError) {
    const { error: rpcError } = await supabase.rpc('ensure_session_whiteboard', {
      p_session_id: session.id,
    })
    if (rpcError) {
      console.warn('Whiteboard bootstrap skipped:', whiteboardError.message, rpcError.message)
    }
  }

  return session as LessonSessionRow
}

export async function setSessionStage(sessionId: string, stage: string) {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('lesson_sessions')
    .update({ current_stage: stage, status: 'active' })
    .eq('id', sessionId)
    .select('*')
    .single()
  if (error) throw error
  return data as LessonSessionRow
}

export async function updateSessionStatus(sessionId: string, status: SessionStatus) {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('lesson_sessions')
    .update({ status })
    .eq('id', sessionId)
    .select('*')
    .single()
  if (error) throw error
  return data as LessonSessionRow
}

export async function loadLatestTeacherSession() {
  const supabase = getSupabase()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()
  if (userError) throw userError
  if (!user) return null

  const { data, error } = await supabase
    .from('lesson_sessions')
    .select('*')
    .eq('teacher_id', user.id)
    .in('status', ['waiting', 'active', 'paused'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return data as LessonSessionRow | null
}

export async function loadSessionById(sessionId: string) {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('lesson_sessions')
    .select('*')
    .eq('id', sessionId)
    .maybeSingle()
  if (error) throw error
  return data as LessonSessionRow | null
}
