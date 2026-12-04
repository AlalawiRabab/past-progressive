import { getSupabase } from '../lib/supabase'
import { PRE_POST_QUESTIONS } from '../lib/assessmentBank'

export async function startAttempt(input: {
  sessionId: string
  participantId: string
  assessmentType: 'pre' | 'post'
}) {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('assessment_attempts')
    .upsert(
      {
        session_id: input.sessionId,
        participant_id: input.participantId,
        assessment_type: input.assessmentType,
        status: 'in_progress',
        max_score: PRE_POST_QUESTIONS.reduce((sum, q) => sum + q.points, 0),
      },
      { onConflict: 'session_id,participant_id,assessment_type' },
    )
    .select('*')
    .single()
  if (error) throw error
  return data
}

/** Persist one answer immediately so the teacher live panel updates without full submit. */
export async function saveAnswerProgress(input: {
  attemptId: string
  questionId: string
  value: string
}) {
  const supabase = getSupabase()
  const question = PRE_POST_QUESTIONS.find((q) => q.id === input.questionId)
  if (!question) throw new Error('Unknown question')
  const needsReview = Boolean(question.writing)
  const given = input.value
  const isCorrect = needsReview || !given ? null : given === question.answer
  const { error } = await supabase.from('assessment_answers').upsert(
    {
      attempt_id: input.attemptId,
      question_id: question.id,
      skill: question.skill,
      answer: { value: given },
      is_correct: isCorrect,
      score: isCorrect ? question.points : needsReview ? null : given ? 0 : null,
      needs_teacher_review: needsReview,
    },
    { onConflict: 'attempt_id,question_id' },
  )
  if (error) throw error
}

export async function submitAttempt(input: {
  attemptId: string
  answers: Record<string, string>
}) {
  const supabase = getSupabase()
  let autoScore = 0
  let maxAuto = 0

  for (const question of PRE_POST_QUESTIONS) {
    const given = input.answers[question.id] ?? ''
    const needsReview = Boolean(question.writing)
    const isCorrect = needsReview ? null : given === question.answer
    if (!needsReview) {
      maxAuto += question.points
      if (isCorrect) autoScore += question.points
    }
    const { error } = await supabase.from('assessment_answers').upsert(
      {
        attempt_id: input.attemptId,
        question_id: question.id,
        skill: question.skill,
        answer: { value: given },
        is_correct: isCorrect,
        score: isCorrect ? question.points : needsReview ? null : 0,
        needs_teacher_review: needsReview,
      },
      { onConflict: 'attempt_id,question_id' },
    )
    if (error) throw error
  }

  const percent = maxAuto > 0 ? (autoScore / maxAuto) * 100 : null
  const { data, error } = await supabase
    .from('assessment_attempts')
    .update({
      status: 'submitted',
      submitted_at: new Date().toISOString(),
      score: autoScore,
      percent,
    })
    .eq('id', input.attemptId)
    .select('*')
    .single()
  if (error) throw error
  return data
}

export interface LiveStudentAssessmentRow {
  participantId: string
  displayName: string
  teamId: string | null
  teamKey?: string | null
  isOnline: boolean
  attemptId: string | null
  attemptStatus: string | null
  score: number | null
  maxScore: number | null
  percent: number | null
  submittedAt: string | null
  answers: Array<{
    questionId: string
    value: string
    isCorrect: boolean | null
    score: number | null
    needsReview: boolean
    updatedAt?: string
  }>
}

export async function fetchLiveAssessmentBoard(
  sessionId: string,
  assessmentType: 'pre' | 'post',
): Promise<LiveStudentAssessmentRow[]> {
  const supabase = getSupabase()
  const [participantsRes, attemptsRes, teamsRes] = await Promise.all([
    supabase
      .from('session_participants')
      .select('id, display_name, team_id, is_online')
      .eq('session_id', sessionId)
      .eq('role', 'student')
      .order('display_name'),
    supabase
      .from('assessment_attempts')
      .select('id, participant_id, status, score, max_score, percent, submitted_at')
      .eq('session_id', sessionId)
      .eq('assessment_type', assessmentType),
    supabase.from('teams').select('id, team_key').eq('session_id', sessionId),
  ])
  if (participantsRes.error) throw participantsRes.error
  if (attemptsRes.error) throw attemptsRes.error

  const teamKeyById = new Map(
    (teamsRes.data ?? []).map((t) => [t.id as string, t.team_key as string]),
  )
  const attempts = attemptsRes.data ?? []
  const attemptIds = attempts.map((a) => a.id as string)
  let answers: Array<Record<string, unknown>> = []
  if (attemptIds.length) {
    const { data, error } = await supabase
      .from('assessment_answers')
      .select('attempt_id, question_id, answer, is_correct, score, needs_teacher_review, created_at')
      .in('attempt_id', attemptIds)
    if (error) throw error
    answers = data ?? []
  }

  return (participantsRes.data ?? []).map((p) => {
    const attempt = attempts.find((a) => a.participant_id === p.id)
    const attemptAnswers = answers
      .filter((a) => a.attempt_id === attempt?.id)
      .map((a) => ({
        questionId: String(a.question_id),
        value: String((a.answer as { value?: string } | null)?.value ?? ''),
        isCorrect: (a.is_correct as boolean | null) ?? null,
        score: (a.score as number | null) ?? null,
        needsReview: Boolean(a.needs_teacher_review),
        updatedAt: a.created_at as string | undefined,
      }))
    return {
      participantId: p.id as string,
      displayName: (p.display_name as string) || 'Unnamed student',
      teamId: (p.team_id as string | null) ?? null,
      teamKey: p.team_id ? teamKeyById.get(p.team_id as string) ?? null : null,
      isOnline: Boolean(p.is_online),
      attemptId: (attempt?.id as string | undefined) ?? null,
      attemptStatus: (attempt?.status as string | undefined) ?? null,
      score: (attempt?.score as number | null | undefined) ?? null,
      maxScore: (attempt?.max_score as number | null | undefined) ?? null,
      percent: (attempt?.percent as number | null | undefined) ?? null,
      submittedAt: (attempt?.submitted_at as string | null | undefined) ?? null,
      answers: attemptAnswers,
    }
  })
}

export async function saveSelfAssessment(input: {
  sessionId: string
  participantId: string
  ratings: Record<string, number>
}) {
  const supabase = getSupabase()
  const rows = Object.entries(input.ratings).map(([skill_key, level]) => ({
    session_id: input.sessionId,
    participant_id: input.participantId,
    skill_key,
    level,
    updated_at: new Date().toISOString(),
  }))
  const { error } = await supabase
    .from('self_assessments')
    .upsert(rows, { onConflict: 'session_id,participant_id,skill_key' })
  if (error) throw error
}

export async function fetchLearningImpact(sessionId: string) {
  const supabase = getSupabase()
  const [participants, pre, post, self, teams, submissions, board] = await Promise.all([
    supabase
      .from('session_participants')
      .select('id, display_name, is_online, role')
      .eq('session_id', sessionId)
      .eq('role', 'student'),
    supabase
      .from('assessment_attempts')
      .select('*')
      .eq('session_id', sessionId)
      .eq('assessment_type', 'pre')
      .eq('status', 'submitted'),
    supabase
      .from('assessment_attempts')
      .select('*')
      .eq('session_id', sessionId)
      .eq('assessment_type', 'post')
      .eq('status', 'submitted'),
    supabase.from('self_assessments').select('*').eq('session_id', sessionId),
    supabase.from('teams').select('*').eq('session_id', sessionId),
    supabase.from('team_submissions').select('id').eq('session_id', sessionId),
    supabase
      .from('whiteboard_items')
      .select('id')
      .eq('session_id', sessionId)
      .eq('status', 'active'),
  ])

  const students = participants.data ?? []
  const preRows = pre.data ?? []
  const postRows = post.data ?? []
  const avg = (rows: Array<{ percent?: number | null; score?: number | null }>) => {
    if (!rows.length) return null
    const values = rows
      .map((r) => (typeof r.percent === 'number' ? r.percent : null))
      .filter((v): v is number => v !== null)
    if (!values.length) return null
    return values.reduce((a, b) => a + b, 0) / values.length
  }

  const preAvg = avg(preRows)
  const postAvg = avg(postRows)
  const paired = students
    .map((s) => {
      const a = preRows.find((r) => r.participant_id === s.id)
      const b = postRows.find((r) => r.participant_id === s.id)
      if (typeof a?.percent !== 'number' || typeof b?.percent !== 'number') return null
      return b.percent - a.percent
    })
    .filter((v): v is number => v !== null)

  const growth =
    paired.length > 0 ? paired.reduce((a, b) => a + b, 0) / paired.length : null

  const nameById = new Map(students.map((s) => [s.id as string, s.display_name as string]))
  const needsSupportIds = postRows
    .filter((r) => Number(r.percent) < 60)
    .map((r) => r.participant_id as string)

  const pairedRows = students
    .map((s) => {
      const a = preRows.find((r) => r.participant_id === s.id)
      const b = postRows.find((r) => r.participant_id === s.id)
      if (typeof a?.percent !== 'number' || typeof b?.percent !== 'number') return null
      return {
        participantId: s.id as string,
        displayName: (s.display_name as string) || 'Unnamed student',
        pre: a.percent as number,
        post: b.percent as number,
        growth: (b.percent as number) - (a.percent as number),
      }
    })
    .filter((v): v is NonNullable<typeof v> => v !== null)

  return {
    registered: students.length,
    online: students.filter((s) => s.is_online).length,
    preAvg,
    postAvg,
    growth,
    masteryPre: preRows.filter((r) => Number(r.percent) >= 80).length,
    masteryPost: postRows.filter((r) => Number(r.percent) >= 80).length,
    selfCount: (self.data ?? []).length,
    teams: teams.data ?? [],
    submissions: (submissions.data ?? []).length,
    boardItems: (board.data ?? []).length,
    needsSupport: needsSupportIds,
    needsSupportNames: needsSupportIds.map((id) => nameById.get(id) || id),
    pairedStudents: pairedRows,
    matchedParticipants: pairedRows.length,
  }
}
