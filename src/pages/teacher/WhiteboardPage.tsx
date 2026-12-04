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

function saveLabel(status: string) {
  switch (status) {
    case 'saving':
      return 'Saving…'
    case 'saved':
      return 'All Changes Saved'
    case 'pending':
      return 'Pending Synchronization'
    case 'failed':
      return 'Save Failed'
    case 'locked':
      return 'Whiteboard Locked'
    default:
      return null
  }
}

export function WhiteboardPage() {
  const navigate = useNavigate()
  const session = useSessionStore((s) => s.session)
  const participant = useSessionStore((s) => s.participant)
  const [draft, setDraft] = useState('')
  const [activeTeam, setActiveTeam] = useState<TeamKey>('time_detectives')
  const [status, setStatus] = useState<string | null>(null)

  const canWriteAll = participant?.role === 'teacher'
  const myTeamKey = participant?.teamKey

  const {
    items,
    teams,
    locks,
    syncStatus,
    loading,
    error,
    saveStatus,
    teamIdToKey,
    addCard,
    removeCard,
    lockSection,
  } = useWhiteboardRealtime(session?.id, {
    teacherView: canWriteAll,
    teamKey: canWriteAll ? null : myTeamKey,
  })

  const visibleTeams = useMemo(() => {
    if (canWriteAll) return TEAM_ORDER
    return myTeamKey ? [myTeamKey] : []
  }, [canWriteAll, myTeamKey])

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
      setStatus(null)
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
            <Button onClick={() => navigate(canWriteAll ? '/teacher' : '/student/join')}>
              {canWriteAll ? 'Dashboard' : 'Join'}
            </Button>
          </CardContent>
        </Card>
      </AppShell>
    )
  }

  if (!canWriteAll && !myTeamKey) {
    return (
      <AppShell title="Team Whiteboard">
        <Card>
          <CardContent className="space-y-3 pt-5">
            <p>Join a team before opening the whiteboard.</p>
            <Button onClick={() => navigate('/student/join')}>Join</Button>
          </CardContent>
        </Card>
      </AppShell>
    )
  }

  const saveText = saveLabel(saveStatus)

  return (
    <AppShell
      title={canWriteAll ? 'Detective Investigation Board' : `${TEAM_THEMES[myTeamKey!].name} Board`}
      subtitle={
        loading
          ? 'Loading live board…'
          : canWriteAll
            ? 'Live 2×2 team whiteboard'
            : 'Your team workspace only'
      }
      actions={
        <div className="flex flex-wrap gap-2">
          <ConnectionStatus status={syncStatus} />
          {saveText ? (
            <span
              className={cn(
                'inline-flex items-center rounded-full px-3 py-1.5 text-xs font-semibold',
                saveStatus === 'failed' || saveStatus === 'locked'
                  ? 'bg-[var(--color-error-bg)] text-[#8B3A3A]'
                  : 'bg-[var(--color-success-bg)] text-[#216B45]',
              )}
              data-testid="whiteboard-save-status"
            >
              {saveText}
            </span>
          ) : null}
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
          <Button
            size="sm"
            variant="ghost"
            onClick={() => navigate(canWriteAll ? '/teacher/command' : '/student/mission')}
          >
            Back
          </Button>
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
          disabled={loading || Boolean(error) || Boolean(myTeamKey && locks[myTeamKey!] && !canWriteAll)}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void onAdd()
          }}
          data-testid="whiteboard-draft"
        />
        <Button
          onClick={() => void onAdd()}
          disabled={loading || Boolean(error) || !draft.trim()}
          data-testid="whiteboard-add"
        >
          Add Card
        </Button>
      </div>

      {error || status ? (
        <p
          className={cn(
            'mb-4 rounded-[16px] px-3 py-2 text-sm',
            error || saveStatus === 'failed'
              ? 'bg-[var(--color-error-bg)] text-[#8B3A3A]'
              : 'bg-[var(--color-info-bg)] text-[#24577A]',
          )}
        >
          {error ?? status}
        </p>
      ) : null}

      <div className={cn('grid gap-4', visibleTeams.length > 1 ? 'md:grid-cols-2' : '')}>
        {visibleTeams.map((teamKey) => {
          const team = TEAM_THEMES[teamKey]
          const teamId = teams[teamKey]?.id
          const sectionItems = items.filter((item) => item.team_id === teamId)
          const locked = Boolean(locks[teamKey])
          return (
            <section
              key={teamKey}
              className="min-h-[260px] rounded-[28px] border border-white p-4 shadow-[var(--shadow-card)]"
              style={{ background: team.background }}
              data-testid={`whiteboard-section-${teamKey}`}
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
                    data-testid="whiteboard-card"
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
                    Live cards will appear here across devices in this team.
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
