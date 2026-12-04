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

async function bumpLiveSettings(
  sessionId: string,
  patch: Record<string, unknown>,
  livePatch: Record<string, unknown>,
) {
  const supabase = getSupabase()
  const { data: current, error: readError } = await supabase
    .from('lesson_sessions')
    .select('settings')
    .eq('id', sessionId)
    .maybeSingle()
  if (readError) throw readError

  const settings = { ...((current?.settings as Record<string, unknown>) ?? {}) }
  const live = { ...((settings.live as Record<string, unknown>) ?? {}) }
  const stageRevision = Number(live.stageRevision ?? 0) + 1
  settings.live = {
    ...live,
    ...livePatch,
    stageRevision,
    updatedAt: new Date().toISOString(),
  }

  const { data, error } = await supabase
    .from('lesson_sessions')
    .update({
      ...patch,
      settings,
      updated_at: new Date().toISOString(),
    })
    .eq('id', sessionId)
    .select('*')
    .single()
  if (error) throw error
  return data as LessonSessionRow
}

export async function setSessionStage(sessionId: string, stage: string) {
  const isAssessment = stage === 'memory_check' || stage === 'final_assessment'
  return bumpLiveSettings(
    sessionId,
    { current_stage: stage, status: 'active' },
    {
      activityId: stage,
      activityType: stage,
      activityClosed: false,
      whiteboardOpen: stage === 'mission_rooms' || stage === 'live_whiteboard',
      assessmentOpen: isAssessment,
      // Teacher-paced assessment always starts at question 0 when entering the stage.
      ...(isAssessment ? { questionIndex: 0, questionRevision: 1 } : {}),
    },
  )
}

/** Teacher Start Lesson — activates session and forces first-stage delivery. */
export async function startLesson(sessionId: string, stage = 'secret_mission') {
  return bumpLiveSettings(
    sessionId,
    { current_stage: stage, status: 'active' },
    {
      activityId: stage,
      activityType: stage,
      activityClosed: false,
      whiteboardOpen: false,
      assessmentOpen: false,
    },
  )
}

export async function setActivityClosed(sessionId: string, closed: boolean) {
  return bumpLiveSettings(sessionId, {}, { activityClosed: closed })
}

/** Teacher-paced assessment question pointer (shared live state). */
export async function setLiveQuestionIndex(sessionId: string, questionIndex: number) {
  return bumpLiveSettings(
    sessionId,
    {},
    {
      questionIndex,
      questionRevision: Number(questionIndex) + 1,
    },
  )
}

export async function updateSessionStatus(sessionId: string, status: SessionStatus) {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('lesson_sessions')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', sessionId)
    .select('*')
    .single()
  if (error) throw error
  return data as LessonSessionRow
}

export function mapSessionRowToLocal(row: LessonSessionRow) {
  const live = ((row.settings as Record<string, unknown> | undefined)?.live ?? {}) as {
    stageRevision?: number
    activityClosed?: boolean
    whiteboardOpen?: boolean
    questionIndex?: number
  }
  return {
    id: row.id,
    joinCode: row.join_code,
    title: row.title,
    status: row.status,
    paceMode: row.pace_mode,
    currentStage: row.current_stage as import('../lib/lesson').LessonStageId,
    stageRevision: Number(live.stageRevision ?? 0),
    updatedAt: row.updated_at,
    activityClosed: Boolean(live.activityClosed),
    whiteboardOpen: live.whiteboardOpen !== false,
    questionIndex: Number(live.questionIndex ?? 0),
  }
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
