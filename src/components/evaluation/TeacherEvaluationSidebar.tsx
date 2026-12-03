import { useState } from 'react'
import { Star } from 'lucide-react'
import { Button } from '../ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card'
import { TEAM_ORDER, TEAM_THEMES, type TeamKey } from '../../lib/teams'
import { TeamBadge } from '../teams/TeamBadge'
import { tryGetSupabase } from '../../lib/supabase'
import type { Json } from '../../types/database'
import { approveTeamMission, requestRevision } from '../../services/missions'

const CRITERIA = [
  { key: 'grammar', label: 'Grammar Accuracy', max: 5 },
  { key: 'communication', label: 'English Communication', max: 5 },
  { key: 'teamwork', label: 'Teamwork', max: 5 },
  { key: 'participation', label: 'Active Participation', max: 5 },
  { key: 'completion', label: 'Mission Completion', max: 5 },
] as const

type ScoreValue = number | 'not_observed' | null

export function TeacherEvaluationSidebar({
  teamKey,
  onTeamChange,
  sessionId,
}: {
  teamKey: TeamKey
  onTeamChange: (key: TeamKey) => void
  sessionId: string
}) {
  const [scores, setScores] = useState<Record<string, ScoreValue>>({})
  const [privateNotes, setPrivateNotes] = useState('')
  const [publicFeedback, setPublicFeedback] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const total = CRITERIA.reduce((sum, item) => {
    const value = scores[item.key]
    return typeof value === 'number' ? sum + value : sum
  }, 0)

  function setScore(key: string, value: ScoreValue) {
    setScores((prev) => ({ ...prev, [key]: value }))
  }

  async function saveEvaluation(approve: boolean) {
    setSaving(true)
    setStatus(null)
    try {
      const supabase = tryGetSupabase()
      if (!supabase) throw new Error('Supabase is not configured.')

      const payload = {
        session_id: sessionId,
        team_key: teamKey,
        scores: scores as Json,
        private_notes: privateNotes,
        public_feedback: publicFeedback,
        total_score: total,
        status: approve ? 'approved' : 'draft',
        updated_at: new Date().toISOString(),
      }

      const { error } = await supabase
        .from('teacher_evaluations')
        .upsert(payload, { onConflict: 'session_id,team_key' })
      if (error) throw error
      if (approve) {
        await approveTeamMission({ sessionId, teamKey, awardPoints: 10 })
      }
      setStatus(approve ? 'Evaluation approved, clue unlocked, points awarded.' : 'Draft saved.')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not save evaluation')
    } finally {
      setSaving(false)
    }
  }

  async function sendRevision() {
    setSaving(true)
    try {
      await requestRevision({
        sessionId,
        teamKey,
        feedback: publicFeedback || 'Please revise your mission answers.',
      })
      setStatus('Mission sent back for revision.')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not request revision')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="h-fit sticky top-24">
      <CardHeader>
        <CardTitle>Teacher Evaluation</CardTitle>
        <div className="flex flex-wrap gap-2 pt-2">
          {TEAM_ORDER.map((key) => (
            <button key={key} type="button" onClick={() => onTeamChange(key)}>
              <TeamBadge teamKey={key} compact={key !== teamKey} />
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div
          className="rounded-[18px] p-3"
          style={{ background: TEAM_THEMES[teamKey].background }}
        >
          <p className="font-bold" style={{ color: TEAM_THEMES[teamKey].accent }}>
            {TEAM_THEMES[teamKey].name}
          </p>
          <p className="text-sm text-[var(--color-text-secondary)]">
            {TEAM_THEMES[teamKey].mission}
          </p>
        </div>

        {CRITERIA.map((criterion) => (
          <div key={criterion.key} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold">{criterion.label}</p>
              <button
                type="button"
                className="text-xs font-semibold text-[var(--color-text-muted)]"
                onClick={() => setScore(criterion.key, 'not_observed')}
              >
                Not Observed
              </button>
            </div>
            <div className="flex gap-1">
              {Array.from({ length: criterion.max }, (_, index) => {
                const value = index + 1
                const active = scores[criterion.key] === value
                return (
                  <button
                    key={value}
                    type="button"
                    aria-label={`${criterion.label} ${value} stars`}
                    onClick={() => setScore(criterion.key, value)}
                    className="rounded-full p-1"
                  >
                    <Star
                      className="h-5 w-5"
                      fill={active ? '#E8C96A' : 'transparent'}
                      stroke={active ? '#C9A227' : '#C9C4D8'}
                    />
                  </button>
                )
              })}
            </div>
            {scores[criterion.key] === 'not_observed' ? (
              <p className="text-xs font-semibold text-[#8062B9]">Marked as Not Observed</p>
            ) : null}
          </div>
        ))}

        <label className="block space-y-1 text-sm font-semibold">
          <span>Private Notes</span>
          <textarea
            className="min-h-20 w-full rounded-[16px] border border-[var(--color-border)] p-3 text-sm"
            value={privateNotes}
            onChange={(e) => setPrivateNotes(e.target.value)}
          />
        </label>
        <label className="block space-y-1 text-sm font-semibold">
          <span>Public Feedback</span>
          <textarea
            className="min-h-20 w-full rounded-[16px] border border-[var(--color-border)] p-3 text-sm"
            value={publicFeedback}
            onChange={(e) => setPublicFeedback(e.target.value)}
          />
        </label>

        <p className="text-sm font-bold">
          Total (observed only): {total} / 25
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={saving} onClick={() => void saveEvaluation(false)}>
            Save Draft
          </Button>
          <Button size="sm" variant="success" disabled={saving} onClick={() => void saveEvaluation(true)}>
            Approve + Unlock Clue
          </Button>
          <Button size="sm" variant="secondary" disabled={saving} onClick={() => void sendRevision()}>
            Request Revision
          </Button>
        </div>
        {status ? <p className="text-sm text-[var(--color-text-secondary)]">{status}</p> : null}
      </CardContent>
    </Card>
  )
}
