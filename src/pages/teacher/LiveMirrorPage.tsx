import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Card, CardContent } from '../../components/ui/Card'
import { ConnectionStatus } from '../../components/ui/ConnectionStatus'
import { TeamBadge } from '../../components/teams/TeamBadge'
import { TEAM_THEMES } from '../../lib/teams'
import { useSessionStore } from '../../store/sessionStore'
import { TeacherEvaluationSidebar } from '../../components/evaluation/TeacherEvaluationSidebar'
import { useLiveMirror } from '../../hooks/useLiveMirror'
import { useTimersRealtime } from '../../hooks/useTimersRealtime'
import { formatTimer } from '../../services/timers'
import { TEAM_ORDER, type TeamKey } from '../../lib/teams'
import type { TeamLiveState } from '../../services/mirror'

export function LiveMirrorPage() {
  const navigate = useNavigate()
  const session = useSessionStore((s) => s.session)
  const [focusTeam, setFocusTeam] = useState<TeamKey | 'all'>('all')
  const [frozen, setFrozen] = useState(false)
  const [frozenTeams, setFrozenTeams] = useState<TeamLiveState[]>([])
  const [hideNames, setHideNames] = useState(true)
  const [selectedTeam, setSelectedTeam] = useState<TeamKey>(TEAM_ORDER[0])

  const { teams, syncStatus, error, refresh } = useLiveMirror(session?.id)
  const { timers } = useTimersRealtime(session?.id)

  const visible = (frozen ? frozenTeams : teams).filter((team) =>
    focusTeam === 'all' ? true : team.teamKey === focusTeam,
  )

  if (!session) {
    return (
      <AppShell title="Live Mission Mirror">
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
      title="Live Mission Mirror"
      subtitle={frozen ? 'Display frozen (students continue working)' : 'Live updates enabled'}
      actions={
        <div className="flex flex-wrap gap-2">
          <ConnectionStatus status={syncStatus} />
          <Button size="sm" variant="secondary" onClick={() => setFocusTeam('all')}>
            Quad View
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              if (!frozen) setFrozenTeams(teams)
              setFrozen((v) => !v)
            }}
          >
            {frozen ? 'Resume Live' : 'Freeze Display'}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setHideNames((v) => !v)}>
            {hideNames ? 'Show Names' : 'Hide Names'}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => void refresh()}>
            Refresh
          </Button>
        </div>
      }
    >
      {error ? (
        <p className="mb-4 rounded-[16px] bg-[var(--color-error-bg)] px-3 py-2 text-sm text-[#8B3A3A]">
          {error}
        </p>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <div className={`grid gap-4 ${visible.length > 1 ? 'md:grid-cols-2' : ''}`}>
          {visible.map((teamState) => {
            const team = TEAM_THEMES[teamState.teamKey]
            const timer = timers.find((t) => t.scope === 'team' && t.team_key === teamState.teamKey)
            return (
              <div
                key={teamState.teamKey}
                className="min-h-[300px] rounded-[28px] border border-white p-4 shadow-[var(--shadow-card)]"
                style={{
                  background: team.background,
                  boxShadow: teamState.completedAt ? '0 0 0 4px #E8C96A' : undefined,
                }}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <TeamBadge teamKey={teamState.teamKey} />
                  <Button size="sm" variant="ghost" onClick={() => setFocusTeam(teamState.teamKey)}>
                    Focus
                  </Button>
                </div>
                <div className="rounded-[20px] bg-white/90 p-4 space-y-2">
                  <p className="font-bold text-[var(--color-text-heading)]">{team.mission}</p>
                  <p className="text-sm text-[var(--color-text-secondary)]">Skill: {team.skill}</p>
                  <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                    <span className="rounded-full bg-[var(--color-cream)] px-2 py-1">
                      Online: {teamState.onlineCount}
                    </span>
                    <span className="rounded-full bg-[var(--color-cream)] px-2 py-1">
                      Board: {teamState.boardItemCount}
                    </span>
                    <span className="rounded-full bg-[var(--color-cream)] px-2 py-1">
                      Status: {teamState.missionStatus}
                    </span>
                    <span className="rounded-full bg-[var(--color-cream)] px-2 py-1">
                      Score: {teamState.score}
                    </span>
                  </div>
                  {timer ? (
                    <p className="text-lg font-extrabold" style={{ color: team.accent }}>
                      {formatTimer(timer.remaining)} · {timer.status}
                    </p>
                  ) : null}
                  {teamState.signal ? (
                    <p className="rounded-[12px] bg-[var(--color-warning-bg)] px-2 py-1 text-sm text-[#7A5B00]">
                      Signal: {teamState.signal.signal_type}
                      {teamState.signal.teacher_response
                        ? ` → ${teamState.signal.teacher_response}`
                        : ''}
                    </p>
                  ) : null}
                  <div className="rounded-[14px] border border-[var(--color-border)] p-3 text-sm">
                    <p className="font-semibold">Live whiteboard stickies</p>
                    {(teamState.boardItems ?? []).length === 0 ? (
                      <p className="mt-1 text-[var(--color-text-muted)]">No cards yet.</p>
                    ) : (
                      <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto">
                        {teamState.boardItems.map((item) => (
                          <li
                            key={item.id}
                            className="rounded-[10px] bg-[#FFF3BF] px-2 py-1 text-sm"
                            data-testid="mirror-sticky"
                          >
                            {item.text}
                            {item.authorName && !hideNames ? (
                              <span className="ml-1 text-[10px] text-[var(--color-text-muted)]">
                                · {item.authorName}
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="rounded-[14px] border border-[var(--color-border)] p-3 text-sm">
                    <p className="font-semibold">Latest mission submission</p>
                    {teamState.submission ? (
                      <pre className="mt-1 whitespace-pre-wrap text-[var(--color-text-secondary)]">
                        {JSON.stringify(teamState.submission.content, null, 2)}
                      </pre>
                    ) : (
                      <p className="text-[var(--color-text-muted)]">No submission yet.</p>
                    )}
                  </div>
                  <p className="text-xs font-semibold" style={{ color: team.accent }}>
                    {hideNames ? 'Student names hidden' : 'Names mode on'} · Clue: {team.clue}
                    {teamState.completedAt ? ' · Mission bell rung' : ''}
                  </p>
                  <Button size="sm" variant="secondary" onClick={() => setSelectedTeam(teamState.teamKey)}>
                    Evaluate
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
        <TeacherEvaluationSidebar
          teamKey={selectedTeam}
          onTeamChange={setSelectedTeam}
          sessionId={session.id}
        />
      </div>
    </AppShell>
  )
}
