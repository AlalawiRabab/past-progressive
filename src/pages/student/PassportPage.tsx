import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { PASSPORT_SKILLS } from '../../lib/assessmentBank'
import { useSessionStore } from '../../store/sessionStore'
import { saveSelfAssessment } from '../../services/assessments'

const LEVELS = [
  { value: 1, label: 'I need help', color: '#FFE0E0' },
  { value: 2, label: 'I am learning', color: '#FFF3BF' },
  { value: 3, label: 'I can do it', color: '#DCEEFF' },
  { value: 4, label: 'I can teach others', color: '#D9F5E1' },
]

export function PassportPage() {
  const navigate = useNavigate()
  const session = useSessionStore((s) => s.session)
  const participant = useSessionStore((s) => s.participant)
  const [ratings, setRatings] = useState<Record<string, number>>({})
  const [status, setStatus] = useState<string | null>(null)

  async function save() {
    if (!session || !participant) return
    try {
      await saveSelfAssessment({
        sessionId: session.id,
        participantId: participant.id,
        ratings,
      })
      setStatus('Passport saved.')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not save passport')
    }
  }

  if (!session || !participant) {
    return (
      <AppShell title="My Detective Passport">
        <Button onClick={() => navigate('/student/join')}>Join first</Button>
      </AppShell>
    )
  }

  return (
    <AppShell title="My Detective Passport" subtitle={participant.displayName}>
      <Card>
        <CardHeader>
          <CardTitle>Self-Assessment</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {PASSPORT_SKILLS.map((skill) => (
            <div key={skill.key} className="rounded-[18px] bg-[var(--color-cream)] p-4">
              <p className="font-semibold">{skill.label}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {LEVELS.map((level) => (
                  <button
                    key={level.value}
                    type="button"
                    className="rounded-full px-3 py-1.5 text-xs font-bold"
                    style={{
                      background: level.color,
                      outline: ratings[skill.key] === level.value ? '2px solid #8062B9' : undefined,
                    }}
                    onClick={() =>
                      setRatings((prev) => ({ ...prev, [skill.key]: level.value }))
                    }
                  >
                    {level.value} · {level.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <Button onClick={() => void save()}>Save Passport</Button>
          {status ? <p className="text-sm text-[var(--color-text-secondary)]">{status}</p> : null}
        </CardContent>
      </Card>
    </AppShell>
  )
}
