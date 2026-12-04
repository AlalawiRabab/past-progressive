import { useState } from 'react'
import { Bell } from 'lucide-react'
import { Button } from '../ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card'
import { TEAM_THEMES, type TeamKey } from '../../lib/teams'
import { tryGetSupabase } from '../../lib/supabase'
import { playTeamSound } from '../../lib/audio'
import { stopTeamTimer } from '../../services/timers'

export function MissionBell({
  teamKey,
  sessionId,
}: {
  teamKey: TeamKey
  sessionId: string
}) {
  const team = TEAM_THEMES[teamKey]
  const [completed, setCompleted] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function ringBell() {
    if (completed || busy) return
    const confirmed = window.confirm('Are you sure your team has completed the mission?')
    if (!confirmed) return

    setBusy(true)
    setStatus(null)
    try {
      const supabase = tryGetSupabase()
      if (!supabase) throw new Error('Supabase is not configured.')

      const idempotencyKey = `${sessionId}:${teamKey}:completion:1`
      const { error } = await supabase.from('mission_completion_events').insert({
        session_id: sessionId,
        team_key: teamKey,
        idempotency_key: idempotencyKey,
        completed_at: new Date().toISOString(),
      })

      if (error) {
        if (error.code === '23505') {
          setCompleted(true)
          setStatus('Mission already marked complete.')
          return
        }
        throw error
      }

      await stopTeamTimer(sessionId, teamKey).catch(() => undefined)
      // Soft local feedback only — teacher Command Center owns classroom bell audio.
      playTeamSound(teamKey)
      setCompleted(true)
      setStatus('Mission Accomplished! Teacher has been notified.')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not ring the bell')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card
      className={completed ? 'ring-4 ring-[#E8C96A]' : undefined}
      style={{ background: completed ? '#FFFDF8' : undefined }}
    >
      <CardHeader>
        <CardTitle>Mission Complete</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <Button
          className="w-full"
          size="lg"
          disabled={completed || busy}
          onClick={ringBell}
          style={{ background: team.primary, color: team.accent }}
        >
          <Bell className="h-5 w-5" />
          Ring the Bell – Mission Complete
        </Button>
        {status ? (
          <p className="rounded-[16px] bg-[var(--color-completion-bg)] px-3 py-2 text-sm text-[#7A5B00]">
            {status}
          </p>
        ) : (
          <p className="text-sm text-[var(--color-text-secondary)]">
            Clues unlock only after teacher approval — not when the bell rings.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
