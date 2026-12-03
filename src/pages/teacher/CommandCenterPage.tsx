import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Presentation,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { ConnectionStatus } from '../../components/ui/ConnectionStatus'
import { TeamBadge } from '../../components/teams/TeamBadge'
import { DEFAULT_LESSON_STAGES } from '../../lib/lesson'
import { TEAM_ORDER, TEAM_THEMES } from '../../lib/teams'
import { useSessionStore } from '../../store/sessionStore'
import {
  loadLatestTeacherSession,
  setSessionStage,
  updateSessionStatus,
} from '../../services/sessions'
import type { LessonStageId } from '../../lib/lesson'
import { TeacherEvaluationSidebar } from '../../components/evaluation/TeacherEvaluationSidebar'
import { TimerControls } from '../../components/timers/TimerControls'
import { useLiveMirror } from '../../hooks/useLiveMirror'
import { useSessionRealtime } from '../../hooks/useSessionRealtime'
import { unlockAudio } from '../../lib/audio'
import { formatTimer } from '../../services/timers'
import { useTimersRealtime } from '../../hooks/useTimersRealtime'
import { tryGetSupabase } from '../../lib/supabase'
import { ErrorBoundary } from '../../components/system/ErrorBoundary'

export function CommandCenterPage() {
  return (
    <ErrorBoundary label="Command Center">
      <CommandCenterInner />
    </ErrorBoundary>
  )
}

function CommandCenterInner() {
  const navigate = useNavigate()
  const session = useSessionStore((s) => s.session)
  const setStage = useSessionStore((s) => s.setStage)
  const setSession = useSessionStore((s) => s.setSession)
  const [muted, setMuted] = useState(false)
  const [selectedTeam, setSelectedTeam] = useState(TEAM_ORDER[0])
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [persistReady, setPersistReady] = useState(() => useSessionStore.persist.hasHydrated())
  const [hydrating, setHydrating] = useState(!session)

  const { connected } = useSessionRealtime(session?.id)
  const { teams: liveTeams } = useLiveMirror(session?.id)
  const { timers } = useTimersRealtime(session?.id)

  useEffect(() => {
    if (useSessionStore.persist.hasHydrated()) {
      setPersistReady(true)
      return
    }
    return useSessionStore.persist.onFinishHydration(() => setPersistReady(true))
  }, [])

  useEffect(() => {
    if (!persistReady) return
    if (session) {
      setHydrating(false)
      return
    }
    let cancelled = false
    setHydrating(true)
    void loadLatestTeacherSession()
      .then((latest) => {
        if (cancelled || !latest) return
        setSession({
          id: latest.id,
          joinCode: latest.join_code,
          title: latest.title,
          status: latest.status,
          paceMode: latest.pace_mode,
          currentStage: latest.current_stage as LessonStageId,
        })
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setHydrating(false)
      })
    return () => {
      cancelled = true
    }
  }, [persistReady, session, setSession])

  const stageIndex = useMemo(() => {
    if (!session?.currentStage) return 0
    const idx = DEFAULT_LESSON_STAGES.findIndex((s) => s.id === session.currentStage)
    return idx >= 0 ? idx : 0
  }, [session?.currentStage])

  if (!persistReady || !session) {
    return (
      <AppShell title="Command Center">
        <Card>
          <CardContent className="space-y-3 pt-5" data-testid="command-empty-state">
            <p>
              {!persistReady || hydrating
                ? 'Restoring your latest session…'
                : 'Create or resume a session from the Teacher Dashboard first.'}
            </p>
            {persistReady && !hydrating ? (
              <Button onClick={() => navigate('/teacher')} data-testid="command-go-dashboard">
                Go to Dashboard
              </Button>
            ) : null}
          </CardContent>
        </Card>
      </AppShell>
    )
  }

  async function moveStage(delta: number) {
    const next = DEFAULT_LESSON_STAGES[stageIndex + delta]
    if (!next || !session) return
    setBusy(true)
    setNote(null)
    try {
      const updated = await setSessionStage(session.id, next.id)
      setStage(next.id)
      setSession({
        ...session,
        currentStage: next.id,
        status: updated.status,
      })
      setNote(`Moved to ${next.title}`)
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Could not change stage')
    } finally {
      setBusy(false)
    }
  }

  async function togglePause() {
    if (!session) return
    const nextStatus = session.status === 'paused' ? 'active' : 'paused'
    setBusy(true)
    try {
      const updated = await updateSessionStatus(session.id, nextStatus)
      setSession({ ...session, status: updated.status })
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Could not update status')
    } finally {
      setBusy(false)
    }
  }

  async function acknowledgeSignal(signalId: string, response: string) {
    const supabase = tryGetSupabase()
    if (!supabase) return
    await supabase
      .from('team_signals')
      .update({ teacher_response: response, responded_at: new Date().toISOString() })
      .eq('id', signalId)
    setNote(`Responded: ${response}`)
  }

  return (
    <div className="min-h-dvh">
      <AppShell
        title="Live Classroom Command Center"
        subtitle={`Code ${session.joinCode} · ${(session.currentStage ?? 'secret_mission').replaceAll('_', ' ')}`}
        actions={
          <div className="flex items-center gap-2">
            <ConnectionStatus online={connected} />
            <Button variant="secondary" size="sm" onClick={() => navigate('/teacher/presentation')}>
              <Presentation className="h-4 w-4" />
              Present
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                unlockAudio()
                setMuted((v) => !v)
              }}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </Button>
          </div>
        }
      >
        <div
          className="mb-4 flex flex-wrap items-center gap-2 rounded-[20px] border border-[var(--color-border)] bg-white/80 p-2 shadow-sm"
          data-testid="command-quick-bar"
        >
          <Button
            variant="secondary"
            size="sm"
            data-testid="stage-prev"
            aria-label="Previous stage"
            disabled={busy || stageIndex <= 0}
            onClick={() => void moveStage(-1)}
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </Button>
          <Button
            variant="secondary"
            size="sm"
            data-testid="stage-next"
            aria-label="Next stage"
            disabled={busy || stageIndex >= DEFAULT_LESSON_STAGES.length - 1}
            onClick={() => void moveStage(1)}
          >
            Next <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => void togglePause()}>
            {session.status === 'paused' ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            {session.status === 'paused' ? 'Resume' : 'Pause'}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => navigate('/teacher/mirror')}>
            Live Mirror
          </Button>
          <Button variant="secondary" size="sm" onClick={() => navigate('/teacher/whiteboard')}>
            Whiteboard
          </Button>
          <Button variant="secondary" size="sm" onClick={() => navigate('/teacher/observers')}>
            Observers
          </Button>
          <Button variant="secondary" size="sm" onClick={() => navigate('/teacher/analytics')}>
            Learning Impact
          </Button>
          <Button variant="secondary" size="sm" onClick={() => navigate('/teacher/leaderboard')}>
            Leaderboard
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setSidebarOpen((v) => !v)}>
            {sidebarOpen ? 'Hide Evaluation' : 'Show Evaluation'}
          </Button>
        </div>

        {note ? (
          <p className="mb-4 rounded-[16px] bg-[var(--color-info-bg)] px-3 py-2 text-sm text-[#24577A]">
            {note}
          </p>
        ) : null}

        <div className="mb-4">
          <TimerControls sessionId={session.id} />
        </div>

        <div className={`grid gap-4 ${sidebarOpen ? 'xl:grid-cols-[1fr_320px]' : ''}`}>
          <div className="grid gap-4 md:grid-cols-2">
            {TEAM_ORDER.map((teamKey) => {
              const team = TEAM_THEMES[teamKey]
              const Icon = team.icon
              const live = liveTeams.find((t) => t.teamKey === teamKey)
              const timer = timers.find((t) => t.scope === 'team' && t.team_key === teamKey)
              return (
                <button
                  key={teamKey}
                  type="button"
                  onClick={() => setSelectedTeam(teamKey)}
                  className="rounded-[28px] border border-white/80 p-4 text-left shadow-[var(--shadow-card)] transition hover:-translate-y-0.5"
                  style={{
                    background: team.background,
                    boxShadow: live?.completedAt ? '0 0 0 4px #E8C96A' : undefined,
                  }}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <TeamBadge teamKey={teamKey} />
                    <Bell className="h-4 w-4" style={{ color: team.accent }} />
                  </div>
                  <div className="mb-2 inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white/80">
                    <Icon className="h-5 w-5" style={{ color: team.accent }} />
                  </div>
                  <p className="font-bold text-[var(--color-text-heading)]">{team.mission}</p>
                  <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                    Online {live?.onlineCount ?? 0} · Board {live?.boardItemCount ?? 0} · Score{' '}
                    {live?.score ?? 0}
                  </p>
                  {timer ? (
                    <p className="mt-2 text-lg font-extrabold" style={{ color: team.accent }}>
                      {formatTimer(timer.remaining)}
                    </p>
                  ) : null}
                  {live?.signal ? (
                    <div className="mt-2 space-y-1">
                      <p className="rounded-[12px] bg-white/80 px-2 py-1 text-xs font-semibold">
                        {live.signal.signal_type}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {['Acknowledge', 'I Am Coming', 'Please Wait', 'Grant Extra Time'].map(
                          (label) => (
                            <button
                              key={label}
                              type="button"
                              className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold"
                              onClick={(e) => {
                                e.stopPropagation()
                                setNote(`${team.name}: ${label}`)
                              }}
                            >
                              {label}
                            </button>
                          ),
                        )}
                      </div>
                    </div>
                  ) : (
                    <p
                      className="mt-3 text-xs font-semibold uppercase tracking-wide"
                      style={{ color: team.accent }}
                    >
                      {live?.completedAt ? 'Waiting for teacher review' : 'In progress'}
                    </p>
                  )}
                </button>
              )
            })}
          </div>

          {sidebarOpen ? (
            <TeacherEvaluationSidebar
              teamKey={selectedTeam}
              onTeamChange={setSelectedTeam}
              sessionId={session.id}
            />
          ) : null}
        </div>

        <Card className="mt-4">
          <CardHeader>
            <CardTitle>Bottom Panel</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2 text-sm">
            <Link
              className="rounded-full bg-[var(--color-powder-blue)] px-3 py-1 font-semibold text-[#24577A]"
              to="/teacher/observers"
            >
              Observer QR / Link
            </Link>
            <Link
              className="rounded-full bg-[var(--color-lavender-mist)] px-3 py-1 font-semibold text-[#8062B9]"
              to="/teacher/awards"
            >
              Awards
            </Link>
            <Link
              className="rounded-full bg-[var(--color-aqua-mint)] px-3 py-1 font-semibold text-[#328B77]"
              to="/teacher/reports"
            >
              Reports
            </Link>
            <button
              type="button"
              className="rounded-full bg-[var(--color-cream)] px-3 py-1 font-semibold"
              onClick={() => void acknowledgeSignal}
            >
              Signals live in team cards
            </button>
          </CardContent>
        </Card>
      </AppShell>
    </div>
  )
}
