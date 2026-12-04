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
import { TEAM_ORDER, TEAM_THEMES, type TeamKey } from '../../lib/teams'
import { useSessionStore } from '../../store/sessionStore'
import {
  loadLatestTeacherSession,
  mapSessionRowToLocal,
  setActivityClosed,
  setSessionStage,
  startLesson,
  updateSessionStatus,
} from '../../services/sessions'
import { activityTypeForStage, stageTitle } from '../../lib/liveLesson'
import { TeacherEvaluationSidebar } from '../../components/evaluation/TeacherEvaluationSidebar'
import { TimerControls } from '../../components/timers/TimerControls'
import { LiveAssessmentWorkspace } from '../../components/teacher/LiveAssessmentWorkspace'
import { SlideController } from '../../components/teacher/SlideController'
import { StudentLivePreview } from '../../components/teacher/StudentLivePreview'
import { TeamDiscussionPanel } from '../../components/missions/TeamDiscussionPanel'
import { useLiveMirror } from '../../hooks/useLiveMirror'
import { useSessionRealtime } from '../../hooks/useSessionRealtime'
import { useStageAcknowledgements } from '../../hooks/useStageAcknowledgements'
import { unlockAudio, playTeamSound } from '../../lib/audio'
import { formatTimer } from '../../services/timers'
import { useTimersRealtime } from '../../hooks/useTimersRealtime'
import { tryGetSupabase } from '../../lib/supabase'
import { ErrorBoundary } from '../../components/system/ErrorBoundary'
import { useCompletionBell } from '../../hooks/useCompletionBell'
import { setPresentationMode, type PresentationMode } from '../../services/presentation'
import { fetchLearningImpact } from '../../services/assessments'
import { setSectionLock } from '../../services/whiteboard'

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
  const participant = useSessionStore((s) => s.participant)
  const setStage = useSessionStore((s) => s.setStage)
  const setSession = useSessionStore((s) => s.setSession)
  const [soundsEnabled, setSoundsEnabled] = useState(false)
  const [selectedTeam, setSelectedTeam] = useState(TEAM_ORDER[0])
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [persistReady, setPersistReady] = useState(() => useSessionStore.persist.hasHydrated())
  const [hydrating, setHydrating] = useState(!session)

  const {
    syncStatus: sessionSync,
    lastSyncAt,
    lastLatencyMs,
    refresh: resyncSession,
  } = useSessionRealtime(session?.id)
  const { teams: liveTeams, syncStatus: mirrorSync } = useLiveMirror(session?.id)
  const { timers } = useTimersRealtime(session?.id)
  const {
    rows: ackRows,
    syncedCount,
    connectedCount,
    totalStudents,
  } = useStageAcknowledgements(session?.id, session?.currentStage, session?.stageRevision)
  const { latest: completionAlert, history: completionHistory, dismiss } = useCompletionBell(
    session?.id,
    soundsEnabled,
  )
  const activityType = activityTypeForStage(session?.currentStage)
  const isAssessment =
    activityType === 'pre_assessment' || activityType === 'post_assessment'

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
        setSession(mapSessionRowToLocal(latest))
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

  const joinedCount = useMemo(
    () => liveTeams.reduce((sum, t) => sum + t.memberNames.length, 0),
    [liveTeams],
  )
  const onlineCount = useMemo(
    () => liveTeams.reduce((sum, t) => sum + t.onlineCount, 0),
    [liveTeams],
  )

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
      const mapped = mapSessionRowToLocal(updated)
      setStage(next.id)
      setSession(mapped)
      setNote(`Students → ${next.title} (rev ${mapped.stageRevision ?? 0})`)
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Could not change stage')
    } finally {
      setBusy(false)
    }
  }

  async function handleStartLesson() {
    if (!session) return
    setBusy(true)
    setNote(null)
    try {
      const first = DEFAULT_LESSON_STAGES[0]?.id ?? 'secret_mission'
      const updated = await startLesson(session.id, first)
      setSession(mapSessionRowToLocal(updated))
      setNote('Lesson started — students leave waiting automatically')
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Could not start lesson')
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
      setSession({ ...session, ...mapSessionRowToLocal(updated) })
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Could not update status')
    } finally {
      setBusy(false)
    }
  }

  async function toggleActivityClosed() {
    if (!session) return
    setBusy(true)
    try {
      const next = !session.activityClosed
      const updated = await setActivityClosed(session.id, next)
      setSession(mapSessionRowToLocal(updated))
      setNote(next ? 'Activity closed for students' : 'Activity reopened for students')
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Could not update activity lock')
    } finally {
      setBusy(false)
    }
  }

  async function handleResync() {
    setBusy(true)
    try {
      await resyncSession()
      setNote('Resynced live lesson state (answers preserved)')
    } finally {
      setBusy(false)
    }
  }

  async function acknowledgeSignal(signalId: string, response: string) {
    const supabase = tryGetSupabase()
    if (!supabase) return
    const { error } = await supabase
      .from('team_signals')
      .update({ teacher_response: response, responded_at: new Date().toISOString() })
      .eq('id', signalId)
    if (error) {
      setNote(error.message)
      return
    }
    setNote(`Responded: ${response}`)
  }

  function openPresentationWindow() {
    const url = `${window.location.origin}${import.meta.env.BASE_URL || '/'}#/teacher/presentation`
    window.open(url, 'eda-presentation', 'noopener,noreferrer,width=1280,height=720')
  }

  async function pushPresentation(mode: PresentationMode, focusTeam?: TeamKey) {
    if (!session) return
    try {
      await setPresentationMode(session.id, mode, focusTeam ? { focusTeam } : {})
      setNote(`Presentation → ${mode}${focusTeam ? ` (${TEAM_THEMES[focusTeam].name})` : ''}`)
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Could not update presentation')
    }
  }

  async function pushLearningImpact() {
    if (!session) return
    try {
      const impact = await fetchLearningImpact(session.id)
      await setPresentationMode(session.id, 'impact', {
        preAvg: impact.preAvg,
        postAvg: impact.postAvg,
        growth: impact.growth,
        registered: impact.registered,
        masteryPost: impact.masteryPost,
      })
      setNote('Presentation → aggregate Learning Impact (no individual grades)')
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Could not load learning impact')
    }
  }

  async function lockTeamBoard(teamKey: TeamKey, locked: boolean) {
    if (!session) return
    try {
      await setSectionLock(session.id, teamKey, locked)
      setNote(`${TEAM_THEMES[teamKey].name}: ${locked ? 'Locked' : 'Opened'}`)
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Could not update lock')
    }
  }

  return (
    <div className="min-h-dvh">
      <AppShell
        title="Live Teaching Studio"
        subtitle={`Code ${session.joinCode} · ${stageTitle(session.currentStage)}`}
        showConnection={false}
        actions={
          <div className="flex items-center gap-2">
            <ConnectionStatus
              status={
                sessionSync === 'live' && mirrorSync === 'live'
                  ? 'live'
                  : sessionSync === 'synchronizing' || mirrorSync === 'synchronizing'
                    ? 'synchronizing'
                    : sessionSync !== 'live'
                      ? sessionSync
                      : mirrorSync
              }
            />
            <Button variant="secondary" size="sm" onClick={openPresentationWindow}>
              <Presentation className="h-4 w-4" />
              Open Presentation
            </Button>
            <Button
              variant={soundsEnabled ? 'primary' : 'secondary'}
              size="sm"
              data-testid="enable-classroom-sounds"
              onClick={() => {
                unlockAudio()
                setSoundsEnabled(true)
                setNote('Classroom sounds enabled')
              }}
            >
              <Volume2 className="h-4 w-4" />
              {soundsEnabled ? 'Sounds On' : 'Enable Sounds'}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSoundsEnabled(false)
              }}
            >
              <VolumeX className="h-4 w-4" />
            </Button>
          </div>
        }
      >
        <Card className="mb-4" data-testid="live-lesson-status">
          <CardContent className="space-y-2 pt-5 text-sm">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#8062B9]">
              Live Lesson State
            </p>
            <p className="text-lg font-extrabold text-[var(--color-text-heading)]">
              {stageTitle(session.currentStage)}
            </p>
            <p className="text-[var(--color-text-secondary)]">
              Activity: {activityTypeForStage(session.currentStage).replaceAll('_', ' ')} · Status:{' '}
              {session.status}
              {session.activityClosed ? ' · CLOSED' : ' · open'}
            </p>
            <p className="text-xs text-[var(--color-text-muted)]">
              Stage revision {session.stageRevision ?? 0}
              {lastSyncAt ? ` · Last sync ${new Date(lastSyncAt).toLocaleTimeString()}` : ''}
              {lastLatencyMs != null ? ` · ~${lastLatencyMs}ms` : ''}
              {' · '}
              Session sync: {sessionSync}
            </p>
            <p className="text-xs font-semibold text-[var(--color-text-secondary)]" data-testid="stage-ack-summary">
              Connected {connectedCount}/{totalStudents} · Synced to this stage {syncedCount}/
              {totalStudents}
              {totalStudents > 0 && syncedCount < totalStudents ? ' · Waiting for sync' : ''}
            </p>
            {ackRows.length > 0 ? (
              <ul className="max-h-28 space-y-1 overflow-y-auto text-xs text-[var(--color-text-secondary)]">
                {ackRows.map((row) => (
                  <li key={row.id}>
                    <strong>{row.display_name}</strong>
                    {row.confirmed_stage
                      ? ` · confirmed ${row.confirmed_stage} rev ${row.confirmed_stage_revision ?? 0}`
                      : ' · not confirmed yet'}
                    {row.is_online ? '' : ' · offline'}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[var(--color-text-muted)]">
                Stage acknowledgements need APPLY_009 (or students have not joined yet).
              </p>
            )}
          </CardContent>
        </Card>

        <div className="mb-4 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <StudentLivePreview
            stage={session.currentStage}
            stageRevision={session.stageRevision}
            questionIndex={session.questionIndex ?? 0}
            focusAck={ackRows[0] ?? null}
            teamKey={selectedTeam}
          />
          <details className="rounded-[24px] border border-[var(--color-border)] bg-white/80 p-4">
            <summary className="cursor-pointer text-sm font-extrabold text-[var(--color-text-heading)]">
              Timers (secondary)
            </summary>
            <div className="mt-3">
              <TimerControls sessionId={session.id} />
            </div>
          </details>
        </div>

        {isAssessment ? (
          <div className="mb-4">
            <LiveAssessmentWorkspace
              sessionId={session.id}
              assessmentType={activityType === 'post_assessment' ? 'post' : 'pre'}
              questionIndex={session.questionIndex ?? 0}
            />
          </div>
        ) : null}

        <div className="mb-4">
          <SlideController sessionId={session.id} />
        </div>

        {(activityType === 'team_mission' || activityType === 'team_whiteboard') && (
          <div className="mb-4">
            <TeamDiscussionPanel
              sessionId={session.id}
              teamKey={selectedTeam}
              teamId={liveTeams.find((t) => t.teamKey === selectedTeam)?.teamId}
              teamIdsByKey={Object.fromEntries(liveTeams.map((t) => [t.teamKey, t.teamId]))}
              displayName={participant?.displayName || session.teacherName || 'Teacher'}
              senderRole="teacher"
              teacherView
            />
          </div>
        )}

        <div
          className="mb-4 flex flex-wrap items-center gap-2 rounded-[20px] border border-[var(--color-border)] bg-white/80 p-2 shadow-sm"
          data-testid="command-quick-bar"
        >
          <span className="rounded-full bg-[var(--color-cream)] px-3 py-1 text-xs font-bold">
            Students {joinedCount} · Online {onlineCount} · Synced {syncedCount}
          </span>
          {session.status === 'waiting' || session.status === 'draft' ? (
            <Button
              size="sm"
              data-testid="start-lesson"
              disabled={busy}
              onClick={() => void handleStartLesson()}
            >
              <Play className="h-4 w-4" /> Start Lesson
            </Button>
          ) : null}
          <Button
            variant="secondary"
            size="sm"
            data-testid="stage-prev"
            aria-label="Previous stage"
            disabled={busy || stageIndex <= 0 || session.status === 'waiting'}
            onClick={() => void moveStage(-1)}
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </Button>
          <Button
            variant="secondary"
            size="sm"
            data-testid="stage-next"
            aria-label="Next stage"
            disabled={
              busy ||
              stageIndex >= DEFAULT_LESSON_STAGES.length - 1 ||
              session.status === 'waiting'
            }
            onClick={() => void moveStage(1)}
          >
            Next <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => void togglePause()}>
            {session.status === 'paused' ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            {session.status === 'paused' ? 'Resume' : 'Pause'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            data-testid="close-activity"
            disabled={busy || session.status === 'waiting'}
            onClick={() => void toggleActivityClosed()}
          >
            {session.activityClosed ? 'Open Activity' : 'Close Activity'}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            data-testid="resync-lesson"
            disabled={busy}
            onClick={() => void handleResync()}
          >
            Resync
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void pushPresentation('lesson')}
          >
            Show Welcome
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void pushPresentation('rooms')}
          >
            Show All Teams
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void pushPresentation('whiteboard', selectedTeam)}
          >
            Show Board
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void pushLearningImpact()}>
            Show Learning Impact
          </Button>
          <Button variant="ghost" size="sm" onClick={() => void pushPresentation('hidden')}>
            Hide Presentation
          </Button>
          <Button variant="secondary" size="sm" onClick={() => navigate('/teacher/mirror')}>
            Live Mirror
          </Button>
          <Button variant="secondary" size="sm" onClick={() => navigate('/teacher/whiteboard')}>
            Whiteboard
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setSidebarOpen((v) => !v)}>
            {sidebarOpen ? 'Hide Evaluation' : 'Show Evaluation'}
          </Button>
        </div>

        {completionAlert ? (
          <div
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border-4 border-[#E8C96A] bg-[#FFFDF8] px-4 py-3"
            data-testid="completion-alert"
            role="alert"
          >
            <div className="flex items-center gap-3">
              <Bell className="h-6 w-6 text-[#B08900]" />
              <div>
                <p className="font-extrabold text-[var(--color-text-heading)]">
                  {TEAM_THEMES[completionAlert.teamKey].name} completed the mission
                </p>
                <p className="text-sm text-[var(--color-text-secondary)]">
                  {new Date(completionAlert.completedAt).toLocaleTimeString()}
                  {!soundsEnabled ? ' · Enable Sounds to hear the team bell' : ''}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setSelectedTeam(completionAlert.teamKey)
                  navigate('/teacher/whiteboard')
                }}
              >
                Open Board
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (soundsEnabled) playTeamSound(completionAlert.teamKey)
                  else {
                    unlockAudio()
                    setSoundsEnabled(true)
                    playTeamSound(completionAlert.teamKey)
                  }
                }}
              >
                Test Bell
              </Button>
              <Button size="sm" variant="ghost" onClick={dismiss}>
                Dismiss
              </Button>
            </div>
          </div>
        ) : null}

        {note ? (
          <p className="mb-4 rounded-[16px] bg-[var(--color-info-bg)] px-3 py-2 text-sm text-[#24577A]">
            {note}
          </p>
        ) : null}

        <div className={`grid gap-4 ${sidebarOpen ? 'xl:grid-cols-[1fr_320px]' : ''}`}>
          <div className="grid gap-4 md:grid-cols-2" data-testid="live-mission-mirror">
            {TEAM_ORDER.map((teamKey) => {
              const team = TEAM_THEMES[teamKey]
              const Icon = team.icon
              const live = liveTeams.find((t) => t.teamKey === teamKey)
              const timer = timers.find((t) => t.scope === 'team' && t.team_key === teamKey)
              return (
                <div
                  key={teamKey}
                  className="rounded-[28px] border border-white/80 p-4 text-left shadow-[var(--shadow-card)]"
                  style={{
                    background: team.background,
                    boxShadow:
                      live?.completedAt || live?.signal
                        ? live?.completedAt
                          ? '0 0 0 4px #E8C96A'
                          : '0 0 0 4px #F0C674'
                        : undefined,
                  }}
                >
                  <button
                    type="button"
                    className="w-full text-left"
                    onClick={() => setSelectedTeam(teamKey)}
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
                      {live?.whiteboardLocked ? ' · Locked' : ''}
                    </p>
                    <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                      {(live?.memberNames ?? []).join(', ') || 'No students yet'}
                    </p>
                    {timer ? (
                      <p className="mt-2 text-lg font-extrabold" style={{ color: team.accent }}>
                        {formatTimer(timer.remaining)}
                      </p>
                    ) : null}
                  </button>

                  {live?.submission?.content ? (
                    <div className="mt-3 rounded-[16px] bg-white/90 p-2">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--color-text-muted)]">
                        Mission answer · {live.submission.status}
                      </p>
                      <p
                        className="mt-1 break-words text-xs font-medium text-[var(--color-text-heading)]"
                        data-testid="mirror-submission"
                      >
                        {String(
                          (live.submission.content as { text?: string }).text ??
                            JSON.stringify(live.submission.content),
                        )}
                      </p>
                    </div>
                  ) : null}

                  <div className="mt-3 max-h-36 space-y-1 overflow-y-auto rounded-[16px] bg-white/90 p-2">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--color-text-muted)]">
                      Live board
                    </p>
                    {(live?.boardItems ?? []).length === 0 ? (
                      <p className="text-xs text-[var(--color-text-muted)]">Waiting for stickies…</p>
                    ) : (
                      (live?.boardItems ?? []).map((item) => (
                        <p
                          key={item.id}
                          className="rounded-[10px] bg-[#FFF3BF] px-2 py-1 text-xs font-medium text-[var(--color-text-heading)]"
                          data-testid="mirror-sticky"
                        >
                          {item.text || '(empty)'}
                          {item.authorName ? (
                            <span className="ml-1 text-[10px] text-[var(--color-text-muted)]">
                              · {item.authorName}
                            </span>
                          ) : null}
                        </p>
                      ))
                    )}
                  </div>

                  {live?.signal && !live.signal.teacher_response ? (
                    <div className="mt-2 space-y-1">
                      <p className="rounded-[12px] bg-white/80 px-2 py-1 text-xs font-semibold">
                        Help: {live.signal.signal_type}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {['Acknowledge', 'I Am Coming', 'Please Wait', 'Grant Extra Time'].map(
                          (label) => (
                            <button
                              key={label}
                              type="button"
                              className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold"
                              onClick={() => void acknowledgeSignal(live.signal!.id, label)}
                            >
                              {label}
                            </button>
                          ),
                        )}
                      </div>
                    </div>
                  ) : live?.signal?.teacher_response ? (
                    <p className="mt-2 text-xs font-semibold text-[#216B45]">
                      Responded: {live.signal.teacher_response}
                    </p>
                  ) : (
                    <p
                      className="mt-3 text-xs font-semibold uppercase tracking-wide"
                      style={{ color: team.accent }}
                    >
                      {live?.completedAt ? 'Waiting for teacher review' : 'In progress'}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void lockTeamBoard(teamKey, !(live?.whiteboardLocked))}
                    >
                      {live?.whiteboardLocked ? 'Unlock' : 'Lock'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void pushPresentation('whiteboard', teamKey)}
                    >
                      Present
                    </Button>
                  </div>
                </div>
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
            <CardTitle>Completion History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {completionHistory.length === 0 ? (
              <p className="text-[var(--color-text-muted)]">No mission bells yet.</p>
            ) : (
              completionHistory.slice(0, 6).map((item) => (
                <p key={item.id}>
                  {TEAM_THEMES[item.teamKey].name} · {new Date(item.completedAt).toLocaleTimeString()}
                </p>
              ))
            )}
            <div className="flex flex-wrap gap-2 pt-2">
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
            </div>
          </CardContent>
        </Card>
      </AppShell>
    </div>
  )
}
