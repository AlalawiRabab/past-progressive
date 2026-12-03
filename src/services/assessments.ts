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
    needsSupport: postRows
      .filter((r) => Number(r.percent) < 60)
      .map((r) => r.participant_id as string),
  }
}
