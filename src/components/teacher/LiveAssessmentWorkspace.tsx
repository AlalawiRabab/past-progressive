import { useMemo, useState } from 'react'
import { PRE_POST_QUESTIONS } from '../../lib/assessmentBank'
import { TEAM_THEMES, type TeamKey } from '../../lib/teams'
import { QuestionRenderer } from '../assessment/QuestionRenderer'
import { ConnectionStatus } from '../ui/ConnectionStatus'
import { Button } from '../ui/Button'
import { useLiveAssessment } from '../../hooks/useLiveAssessment'
import { mapSessionRowToLocal, setLiveQuestionIndex } from '../../services/sessions'
import { useSessionStore } from '../../store/sessionStore'

function statusMeta(row: {
  attemptStatus: string | null
  answers: Array<{ questionId: string; isCorrect: boolean | null; needsReview: boolean; value: string }>
  isOnline: boolean
  questionId: string
}) {
  if (!row.isOnline) return { label: 'Disconnected', tone: 'gray' as const }
  const answer = row.answers.find((a) => a.questionId === row.questionId)
  if (!answer?.value) {
    if (row.attemptStatus === 'in_progress') return { label: 'In Progress', tone: 'yellow' as const }
    return { label: 'Waiting', tone: 'gray' as const }
  }
  if (answer.needsReview || answer.isCorrect == null) return { label: 'Pending Review', tone: 'orange' as const }
  if (answer.isCorrect) return { label: 'Correct', tone: 'green' as const }
  return { label: 'Incorrect', tone: 'red' as const }
}

const toneClass: Record<string, string> = {
  green: 'bg-[var(--color-success-bg)] text-[#216B45]',
  red: 'bg-[var(--color-error-bg)] text-[#8B3A3A]',
  yellow: 'bg-[var(--color-warning-bg)] text-[#7A5B00]',
  orange: 'bg-[#FFF0E0] text-[#9A4E00]',
  gray: 'bg-[var(--color-cream)] text-[var(--color-text-muted)]',
}

export function LiveAssessmentWorkspace({
  sessionId,
  assessmentType,
  questionIndex = 0,
}: {
  sessionId: string
  assessmentType: 'pre' | 'post'
  questionIndex?: number
}) {
  const setSession = useSessionStore((s) => s.setSession)
  const [index, setIndex] = useState(questionIndex)
  const [showModel, setShowModel] = useState(false)
  const [busy, setBusy] = useState(false)
  const { rows, syncStatus, lastLatencyMs, refresh } = useLiveAssessment(sessionId, assessmentType)
  const question = PRE_POST_QUESTIONS[Math.min(index, PRE_POST_QUESTIONS.length - 1)]

  const analytics = useMemo(() => {
    const forQ = rows.map((r) => {
      const a = r.answers.find((x) => x.questionId === question.id)
      return { ...r, answer: a }
    })
    const submitted = forQ.filter((r) => Boolean(r.answer?.value)).length
    const correct = forQ.filter((r) => r.answer?.isCorrect === true).length
    const incorrect = forQ.filter((r) => r.answer?.isCorrect === false).length
    const pending = forQ.filter((r) => r.answer?.needsReview || r.answer?.isCorrect == null && r.answer?.value).length
    const waiting = rows.length - submitted
    return { submitted, correct, incorrect, pending, waiting, total: rows.length }
  }, [rows, question.id])

  async function moveQuestion(delta: number) {
    const next = Math.min(PRE_POST_QUESTIONS.length - 1, Math.max(0, index + delta))
    setIndex(next)
    setBusy(true)
    try {
      const updated = await setLiveQuestionIndex(sessionId, next)
      setSession(mapSessionRowToLocal(updated))
    } catch {
      /* keep local index */
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4" data-testid="live-assessment-workspace">
      <div className="flex flex-wrap items-center gap-2">
        <ConnectionStatus status={syncStatus} />
        {lastLatencyMs != null ? (
          <span className="text-xs text-[var(--color-text-muted)]">Last refresh ~{lastLatencyMs}ms</span>
        ) : null}
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => void refresh()}>
          Refresh answers
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-[24px] border border-[var(--color-border)] bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" disabled={busy || index <= 0} onClick={() => void moveQuestion(-1)}>
              Previous Question
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={busy || index >= PRE_POST_QUESTIONS.length - 1}
              onClick={() => void moveQuestion(1)}
            >
              Next Question
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setShowModel((v) => !v)}>
              {showModel ? 'Hide Model Answer' : 'Reveal Model Answer'}
            </Button>
          </div>
          <QuestionRenderer
            question={question}
            index={index}
            total={PRE_POST_QUESTIONS.length}
            readOnly
            showModelAnswer={showModel}
          />
        </section>

        <section className="rounded-[24px] border border-[var(--color-border)] bg-white p-4 shadow-sm">
          <h3 className="mb-3 text-sm font-extrabold uppercase tracking-[0.12em] text-[#8062B9]">
            Live Student Answers
          </h3>
          <div className="max-h-[28rem] space-y-2 overflow-y-auto pr-1">
            {rows.length === 0 ? (
              <p className="text-sm text-[var(--color-text-muted)]">No Data Yet — waiting for students to join.</p>
            ) : (
              rows.map((row) => {
                const answer = row.answers.find((a) => a.questionId === question.id)
                const meta = statusMeta({
                  ...row,
                  questionId: question.id,
                  answers: row.answers,
                })
                const teamLabel = row.teamKey
                  ? TEAM_THEMES[row.teamKey as TeamKey]?.name ?? row.teamKey
                  : 'No team'
                return (
                  <div
                    key={row.participantId}
                    className="rounded-[16px] border border-[var(--color-border)] bg-[var(--color-cream)] p-3"
                    data-testid="live-student-answer-row"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-extrabold text-[var(--color-text-heading)]">
                          {row.displayName}
                        </p>
                        <p className="text-xs text-[var(--color-text-secondary)]">{teamLabel}</p>
                      </div>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${toneClass[meta.tone]}`}>
                        {meta.label}
                      </span>
                    </div>
                    <p className="mt-2 break-words text-sm text-[var(--color-text-primary)]">
                      {answer?.value ? answer.value : '—'}
                    </p>
                    <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                      Q score {answer?.score ?? '—'} · Total {row.score ?? 0}/{row.maxScore ?? '—'}
                      {row.percent != null ? ` (${Number(row.percent).toFixed(0)}%)` : ''}
                      {row.submittedAt
                        ? ` · submitted ${new Date(row.submittedAt).toLocaleTimeString()}`
                        : ''}
                    </p>
                  </div>
                )
              })
            )}
          </div>
        </section>
      </div>

      <section className="rounded-[20px] border border-[var(--color-border)] bg-white/90 p-4 text-sm">
        <h4 className="font-extrabold text-[var(--color-text-heading)]">Private question analytics</h4>
        {analytics.submitted === 0 ? (
          <p className="mt-2 text-[var(--color-text-muted)]">No Data Yet</p>
        ) : (
          <div className="mt-2 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <Stat label="Students" value={analytics.total} />
            <Stat label="Submitted" value={analytics.submitted} />
            <Stat label="Correct" value={analytics.correct} />
            <Stat label="Incorrect" value={analytics.incorrect} />
            <Stat label="Pending review" value={analytics.pending} />
            <Stat label="Waiting" value={analytics.waiting} />
          </div>
        )}
      </section>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-[14px] bg-[var(--color-cream)] px-3 py-2">
      <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--color-text-muted)]">{label}</p>
      <p className="text-lg font-extrabold text-[var(--color-text-heading)]">{value}</p>
    </div>
  )
}
