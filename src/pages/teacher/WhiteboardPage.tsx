import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Card, CardContent } from '../../components/ui/Card'
import { ConnectionStatus } from '../../components/ui/ConnectionStatus'
import { TeamBadge } from '../../components/teams/TeamBadge'
import { TEAM_ORDER, TEAM_THEMES, type TeamKey } from '../../lib/teams'
import { useSessionStore } from '../../store/sessionStore'
import { useWhiteboardRealtime } from '../../hooks/useWhiteboardRealtime'
import { cn } from '../../lib/cn'

export function WhiteboardPage() {
  const navigate = useNavigate()
  const session = useSessionStore((s) => s.session)
  const participant = useSessionStore((s) => s.participant)
  const [draft, setDraft] = useState('')
  const [activeTeam, setActiveTeam] = useState<TeamKey>('time_detectives')
  const [status, setStatus] = useState<string | null>(null)

  const {
    items,
    teams,
    locks,
    connected,
    loading,
    error,
    teamIdToKey,
    addCard,
    removeCard,
    lockSection,
  } = useWhiteboardRealtime(session?.id)

  const canWriteAll = participant?.role === 'teacher'
  const myTeamKey = participant?.teamKey

  const counts = useMemo(() => {
    return TEAM_ORDER.reduce(
      (acc, key) => {
        const teamId = teams[key]?.id
        acc[key] = teamId ? items.filter((item) => item.team_id === teamId).length : 0
        return acc
      },
      {} as Record<TeamKey, number>,
    )
  }, [items, teams])

  async function onAdd() {
    if (!draft.trim()) return
    setStatus(null)
    try {
      const target = canWriteAll ? activeTeam : myTeamKey
      if (!target) throw new Error('No team selected')
      if (!canWriteAll && target !== myTeamKey) throw new Error('You can only write in your team section')
      await addCard(target, draft.trim(), participant?.role === 'student' ? participant.id : null)
      setDraft('')
      setStatus('Card synced to all devices.')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not add card')
    }
  }

  if (!session) {
    return (
      <AppShell title="Detective Investigation Board">
        <Card>
          <CardContent className="space-y-3 pt-5">
            <p>No active session.</p>
            <Button onClick={() => navigate('/teacher')}>Dashboard</Button>
          </CardContent>
        </Card>
      </AppShell>
    )
  }

  return (
    <AppShell
      title="Detective Investigation Board"
      subtitle={loading ? 'Loading live board…' : 'Live 2×2 team whiteboard'}
      actions={
        <div className="flex flex-wrap gap-2">
          <ConnectionStatus online={connected} label={connected ? 'Board Live' : 'Reconnecting'} />
          {canWriteAll ? (
            <>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void Promise.all(TEAM_ORDER.map((key) => lockSection(key, true)))}
              >
                Lock All
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void Promise.all(TEAM_ORDER.map((key) => lockSection(key, false)))}
              >
                Open All
              </Button>
            </>
          ) : null}
        </div>
      }
    >
      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-[20px] border border-[var(--color-border)] bg-white/80 p-3">
        {canWriteAll ? (
          <label className="text-sm font-semibold">
            Active section
            <select
              className="ml-2 h-10 rounded-[14px] border border-[var(--color-border)] bg-white px-3"
              value={activeTeam}
              onChange={(e) => setActiveTeam(e.target.value as TeamKey)}
            >
              {TEAM_ORDER.map((key) => (
                <option key={key} value={key}>
                  {TEAM_THEMES[key].name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="text-sm font-semibold text-[var(--color-text-secondary)]">
            Writing to your team section only
          </p>
        )}
        <input
          className="h-10 min-w-[220px] flex-1 rounded-[14px] border border-[var(--color-border)] px-3"
          placeholder="Add sticky note / word card"
          value={draft}
          disabled={loading || Boolean(error)}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void onAdd()
          }}
        />
        <Button onClick={() => void onAdd()} disabled={loading || Boolean(error) || !draft.trim()}>
          Add Card
        </Button>
      </div>

      {error || status ? (
        <p
          className={cn(
            'mb-4 rounded-[16px] px-3 py-2 text-sm',
            error ? 'bg-[var(--color-error-bg)] text-[#8B3A3A]' : 'bg-[var(--color-info-bg)] text-[#24577A]',
          )}
        >
          {error ?? status}
        </p>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {TEAM_ORDER.map((teamKey) => {
          const team = TEAM_THEMES[teamKey]
          const teamId = teams[teamKey]?.id
          const sectionItems = items.filter((item) => item.team_id === teamId)
          const locked = Boolean(locks[teamKey])
          return (
            <section
              key={teamKey}
              className="min-h-[260px] rounded-[28px] border border-white p-4 shadow-[var(--shadow-card)]"
              style={{ background: team.background }}
            >
              <div className="mb-3 flex items-center justify-between">
                <TeamBadge teamKey={teamKey} />
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[var(--color-text-muted)]">
                    {counts[teamKey]} items
                  </span>
                  {canWriteAll ? (
                    <Button size="sm" variant="ghost" onClick={() => void lockSection(teamKey, !locked)}>
                      {locked ? 'Locked' : 'Open'}
                    </Button>
                  ) : (
                    <span className="text-xs font-semibold" style={{ color: team.accent }}>
                      {locked ? 'Locked' : 'Open'}
                    </span>
                  )}
                </div>
              </div>
              <div className="relative min-h-[180px] rounded-[20px] bg-white/90 p-3">
                {sectionItems.map((item) => (
                  <div
                    key={item.id}
                    className="absolute max-w-[46%] rounded-[14px] border border-[var(--color-border)] px-3 py-2 text-sm shadow-sm"
                    style={{
                      left: `${item.position_x}%`,
                      top: `${item.position_y}%`,
                      background: item.color ?? '#FFF3BF',
                    }}
                  >
                    <p>{String(item.content?.text ?? '')}</p>
                    {canWriteAll || teamIdToKey.get(item.team_id) === myTeamKey ? (
                      <button
                        type="button"
                        className="mt-1 text-[10px] font-bold text-[#8B3A3A]"
                        onClick={() => void removeCard(item.id)}
                      >
                        Delete
                      </button>
                    ) : null}
                  </div>
                ))}
                {sectionItems.length === 0 ? (
                  <p className="text-sm text-[var(--color-text-muted)]">
                    Live cards will appear here across all devices.
                  </p>
                ) : null}
              </div>
            </section>
          )
        })}
      </div>
    </AppShell>
  )
}
