import { useState } from 'react'
import { Button } from '../ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card'
import type { TeamKey } from '../../lib/teams'
import { tryGetSupabase } from '../../lib/supabase'

const SIGNALS = [
  { key: 'need_help', label: 'We Need Help', icon: '🙋', tone: 'bg-[var(--color-warning-bg)]' },
  { key: 'question', label: 'We Have a Question', icon: '❓', tone: 'bg-[var(--color-info-bg)]' },
  { key: 'more_time', label: 'More Time Please', icon: '⏳', tone: 'bg-[var(--color-butter-yellow)]' },
  { key: 'ready_present', label: 'Ready to Present', icon: '🎤', tone: 'bg-[var(--color-lavender-mist)]' },
  { key: 'ready_review', label: 'Ready for Review', icon: '🔄', tone: 'bg-[var(--color-aqua-mint)]' },
] as const

export function TeamSignalsBar({
  teamKey,
  sessionId,
}: {
  teamKey: TeamKey
  sessionId: string
}) {
  const [cooldownUntil, setCooldownUntil] = useState(0)
  const [status, setStatus] = useState<string | null>(null)

  async function sendSignal(signalKey: (typeof SIGNALS)[number]['key']) {
    if (Date.now() < cooldownUntil) {
      setStatus('Please wait before sending another signal.')
      return
    }
    try {
      const supabase = tryGetSupabase()
      if (!supabase) throw new Error('Supabase is not configured.')
      const { error } = await supabase.from('team_signals').insert({
        session_id: sessionId,
        team_key: teamKey,
        signal_type: signalKey,
      })
      if (error) throw error
      setCooldownUntil(Date.now() + 15_000)
      setStatus('Signal sent to your teacher.')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not send signal')
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Smart Team Signals</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {SIGNALS.map((signal) => (
            <Button
              key={signal.key}
              size="sm"
              variant="secondary"
              className={signal.tone}
              onClick={() => sendSignal(signal.key)}
            >
              <span aria-hidden>{signal.icon}</span>
              {signal.label}
            </Button>
          ))}
        </div>
        {status ? <p className="text-sm text-[var(--color-text-secondary)]">{status}</p> : null}
      </CardContent>
    </Card>
  )
}
