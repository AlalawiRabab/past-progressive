import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { PRE_POST_QUESTIONS } from '../../lib/assessmentBank'
import { activityTypeForStage } from '../../lib/liveLesson'
import { useSessionRealtime } from '../../hooks/useSessionRealtime'
import { useSessionStore } from '../../store/sessionStore'
import { startAttempt, submitAttempt } from '../../services/assessments'

export function AssessmentPage() {
  const { type = 'pre' } = useParams()
  const assessmentType = type === 'post' ? 'post' : 'pre'
  const navigate = useNavigate()
  const session = useSessionStore((s) => s.session)
  const participant = useSessionStore((s) => s.participant)
  useSessionRealtime(session?.id)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [attemptId, setAttemptId] = useState<string | null>(null)
  const [result, setResult] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const questions = useMemo(() => PRE_POST_QUESTIONS, [])

  // Teacher-led: leave assessment when the shared stage moves away.
  useEffect(() => {
    if (!session) return
    const activity = activityTypeForStage(session.currentStage)
    const expected = assessmentType === 'pre' ? 'pre_assessment' : 'post_assessment'
    if (activity !== expected) {
      navigate('/student/live', { replace: true })
    }
  }, [session?.currentStage, session?.stageRevision, session, assessmentType, navigate])

  async function ensureAttempt() {
    if (!session || !participant || attemptId) return attemptId
    const attempt = await startAttempt({
      sessionId: session.id,
      participantId: participant.id,
      assessmentType,
    })
    setAttemptId(attempt.id as string)
    return attempt.id as string
  }

  async function onSubmit() {
    if (!session || !participant) return
    setBusy(true)
    setResult(null)
    try {
      const id = (await ensureAttempt())!
      const saved = await submitAttempt({ attemptId: id, answers })
      setResult(
        `Submitted. Auto score: ${saved.score}/${saved.max_score} (${Number(saved.percent).toFixed(0)}%). Writing answers await teacher review.`,
      )
    } catch (err) {
      setResult(err instanceof Error ? err.message : 'Submit failed')
    } finally {
      setBusy(false)
    }
  }

  if (!session || !participant) {
    return (
      <AppShell title="Assessment">
        <Card>
          <CardContent className="pt-5">
            <Button onClick={() => navigate('/student/join')}>Join first</Button>
          </CardContent>
        </Card>
      </AppShell>
    )
  }

  return (
    <AppShell
      title={assessmentType === 'pre' ? 'Memory Check' : 'Final Assessment'}
      subtitle={session.title}
    >
      <Card>
        <CardHeader>
          <CardTitle>Individual {assessmentType === 'pre' ? 'Pre' : 'Post'}-Assessment</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {questions.map((question) => (
            <div key={question.id} className="rounded-[18px] bg-[var(--color-cream)] p-4">
              <p className="font-semibold">{question.prompt}</p>
              {question.writing ? (
                <textarea
                  className="mt-2 min-h-20 w-full rounded-[14px] border border-[var(--color-border)] p-3 text-sm"
                  value={answers[question.id] ?? ''}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [question.id]: e.target.value }))
                  }
                />
              ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                  {question.options.map((option) => (
                    <button
                      key={option}
                      type="button"
                      className="rounded-full border border-[var(--color-border)] bg-white px-3 py-1.5 text-sm font-semibold"
                      style={{
                        outline: answers[question.id] === option ? '2px solid #8062B9' : undefined,
                      }}
                      onClick={() => setAnswers((prev) => ({ ...prev, [question.id]: option }))}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
          <Button disabled={busy} onClick={() => void onSubmit()}>
            {busy ? 'Saving…' : 'Submit Assessment'}
          </Button>
          {result ? (
            <p className="rounded-[16px] bg-[var(--color-success-bg)] px-3 py-2 text-sm text-[#216B45]">
              {result}
            </p>
          ) : null}
        </CardContent>
      </Card>
    </AppShell>
  )
}
