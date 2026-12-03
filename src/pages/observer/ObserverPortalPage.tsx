import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { Star } from 'lucide-react'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { TeamBadge } from '../../components/teams/TeamBadge'
import { TEAM_ORDER, TEAM_THEMES, type TeamKey } from '../../lib/teams'
import { tryGetSupabase } from '../../lib/supabase'
import { useSessionStore } from '../../store/sessionStore'
import type { Json } from '../../types/database'

const CRITERIA = [
  { key: 'quality', label: 'Quality of Team Output' },
  { key: 'interaction', label: 'Team Interaction' },
  { key: 'creativity', label: 'Creativity' },
  { key: 'organization', label: 'Organization and Presentation' },
] as const

export function ObserverPortalPage() {
  const { sessionId = '' } = useParams()
  const participant = useSessionStore((s) => s.participant)
  const [activeTeam, setActiveTeam] = useState<TeamKey | null>(null)
  const [scores, setScores] = useState<Record<string, number | 'unable'>>({})
  const [notes, setNotes] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const [evaluated, setEvaluated] = useState<TeamKey[]>([])

  async function submit() {
    if (!activeTeam || !participant) return
    setStatus(null)
    try {
      const supabase = tryGetSupabase()
      if (!supabase) throw new Error('Supabase is not configured.')

      const observedScores = CRITERIA.map((c) => scores[c.key]).filter(
        (value): value is number => typeof value === 'number',
      )
      const average =
        observedScores.length > 0
          ? observedScores.reduce((a, b) => a + b, 0) / observedScores.length
          : null

      const { error } = await supabase.from('observer_evaluations').insert({
        session_id: sessionId,
        team_key: activeTeam,
        observer_participant_id: participant.id,
        scores: scores as Json,
        notes,
        average_score: average,
      })

      if (error) {
        if (error.code === '23505') {
          setStatus('You already evaluated this team with this invitation.')
          return
        }
        throw error
      }

      setEvaluated((prev) => [...prev, activeTeam])
      setActiveTeam(null)
      setScores({})
      setNotes('')
      setStatus('Evaluation submitted. Thank you!')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not submit evaluation')
    }
  }

  return (
    <AppShell title="Observers' Evaluation" subtitle="View approved team work and evaluate">
      {status ? (
        <p className="mb-4 rounded-[16px] bg-[var(--color-info-bg)] px-3 py-2 text-sm text-[#24577A]">
          {status}
        </p>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {TEAM_ORDER.map((teamKey) => {
          const team = TEAM_THEMES[teamKey]
          const done = evaluated.includes(teamKey)
          return (
            <Card key={teamKey} style={{ background: team.background }}>
              <CardHeader>
                <TeamBadge teamKey={teamKey} />
                <CardTitle className="pt-2">{team.mission}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-[var(--color-text-secondary)]">
                  Approved team output will appear here. Drafts and private teacher notes stay
                  hidden.
                </p>
                <Button
                  disabled={done}
                  onClick={() => setActiveTeam(teamKey)}
                  style={{ color: team.accent, background: '#fff' }}
                >
                  {done ? 'Evaluated' : 'Evaluate Team'}
                </Button>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {activeTeam ? (
        <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md border-l border-[var(--color-border)] bg-white p-5 shadow-2xl">
          <h3 className="text-xl font-extrabold">Evaluate {TEAM_THEMES[activeTeam].name}</h3>
          <div className="mt-4 space-y-4">
            {CRITERIA.map((criterion) => (
              <div key={criterion.key}>
                <div className="mb-1 flex items-center justify-between">
                  <p className="text-sm font-semibold">{criterion.label}</p>
                  <button
                    type="button"
                    className="text-xs font-semibold text-[var(--color-text-muted)]"
                    onClick={() =>
                      setScores((prev) => ({ ...prev, [criterion.key]: 'unable' }))
                    }
                  >
                    Unable to Observe
                  </button>
                </div>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setScores((prev) => ({ ...prev, [criterion.key]: value }))}
                    >
                      <Star
                        className="h-5 w-5"
                        fill={scores[criterion.key] === value ? '#E8C96A' : 'transparent'}
                        stroke={scores[criterion.key] === value ? '#C9A227' : '#C9C4D8'}
                      />
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <textarea
              className="min-h-24 w-full rounded-[16px] border border-[var(--color-border)] p-3 text-sm"
              placeholder="Encouraging notes (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <div className="flex gap-2">
              <Button onClick={submit}>Submit Evaluation</Button>
              <Button variant="secondary" onClick={() => setActiveTeam(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </AppShell>
  )
}
