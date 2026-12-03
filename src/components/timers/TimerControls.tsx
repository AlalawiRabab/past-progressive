import { Button } from '../ui/Button'
import {
  addTimerSeconds,
  fetchTimers,
  formatTimer,
  pauseTimer,
  startTimer,
  upsertSessionTimer,
  upsertTeamTimer,
} from '../../services/timers'
import { TEAM_ORDER, type TeamKey } from '../../lib/teams'
import { useTimersRealtime } from '../../hooks/useTimersRealtime'

export function TimerControls({ sessionId }: { sessionId: string }) {
  const { timers, refresh, error } = useTimersRealtime(sessionId)
  const sessionTimer = timers.find((t) => t.scope === 'session')

  async function ensureDefaults() {
    await upsertSessionTimer(sessionId, 45 * 60)
    await Promise.all(TEAM_ORDER.map((key) => upsertTeamTimer(sessionId, key, 10 * 60)))
    await refresh()
  }

  async function startAll() {
    await ensureDefaults()
    const rows = await fetchTimers(sessionId)
    for (const timer of rows) {
      const remaining = timer.remaining_seconds ?? timer.duration_seconds
      if (timer.status !== 'finished') await startTimer(timer.id, remaining)
    }
    await refresh()
  }

  async function pauseAll() {
    const rows = await fetchTimers(sessionId)
    for (const timer of rows) {
      if (timer.status === 'running') await pauseTimer(timer)
    }
    await refresh()
  }

  async function addMinutes(teamKey: TeamKey | 'session', minutes: number) {
    const rows = await fetchTimers(sessionId)
    const timer =
      teamKey === 'session'
        ? rows.find((t) => t.scope === 'session')
        : rows.find((t) => t.scope === 'team' && t.team_key === teamKey)
    if (!timer) return
    await addTimerSeconds(timer, minutes * 60)
    await refresh()
  }

  return (
    <div className="rounded-[20px] border border-[var(--color-border)] bg-white/90 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-[var(--color-text-heading)]">Synchronized Timers</p>
          <p className="text-2xl font-extrabold text-[#8062B9]">
            {sessionTimer ? formatTimer(sessionTimer.remaining) : '--:--'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => void ensureDefaults()}>
            Init Timers
          </Button>
          <Button size="sm" onClick={() => void startAll()}>
            Start All
          </Button>
          <Button size="sm" variant="secondary" onClick={() => void pauseAll()}>
            Pause All
          </Button>
          <Button size="sm" variant="ghost" onClick={() => void addMinutes('session', 1)}>
            +1m Session
          </Button>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {TEAM_ORDER.map((key) => {
          const timer = timers.find((t) => t.scope === 'team' && t.team_key === key)
          const warn = timer && timer.remaining <= 300 && timer.status === 'running'
          return (
            <div
              key={key}
              className="rounded-[14px] px-3 py-2 text-sm"
              style={{ background: warn ? 'var(--color-warning-bg)' : 'var(--color-cream)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold capitalize">{key.replaceAll('_', ' ')}</span>
                <span className="font-extrabold">{timer ? formatTimer(timer.remaining) : '--:--'}</span>
              </div>
              <Button size="sm" variant="ghost" className="mt-1" onClick={() => void addMinutes(key, 2)}>
                +2m
              </Button>
            </div>
          )
        })}
      </div>
      {error ? <p className="text-sm text-[#8B3A3A]">{error}</p> : null}
    </div>
  )
}
