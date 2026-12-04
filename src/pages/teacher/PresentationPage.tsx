import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { ConnectionStatus } from '../../components/ui/ConnectionStatus'
import { TEAM_ORDER, TEAM_THEMES, type TeamKey } from '../../lib/teams'
import { DEFAULT_SCHOOL_META } from '../../lib/lesson'
import { useSessionStore } from '../../store/sessionStore'
import { SoftTrophy } from '../../components/brand/SoftIllustrations'
import { unlockAudio } from '../../lib/audio'
import { usePresentationRealtime } from '../../hooks/usePresentationRealtime'
import { useSessionRealtime } from '../../hooks/useSessionRealtime'
import { stageTitle } from '../../lib/liveLesson'
import { setPresentationMode, type PresentationMode } from '../../services/presentation'
import { fetchLeaderboard } from '../../services/scoring'
import { fetchUnlockedClues } from '../../services/missions'
import { useLiveMirror } from '../../hooks/useLiveMirror'

const MODES: PresentationMode[] = [
  'lesson',
  'rooms',
  'whiteboard',
  'leaderboard',
  'qr',
  'mystery',
  'awards',
]

export function PresentationPage() {
  const navigate = useNavigate()
  const session = useSessionStore((s) => s.session)
  const { syncStatus: sessionSync } = useSessionRealtime(session?.id)
  const { mode, focusTeam, syncStatus } = usePresentationRealtime(session?.id)
  const { teams: liveTeams } = useLiveMirror(session?.id)
  const [localMode, setLocalMode] = useState<PresentationMode>('lesson')
  const [hideControls, setHideControls] = useState(false)
  const [scores, setScores] = useState<Array<{ team_key: string; score: number; name: string }>>([])
  const [clues, setClues] = useState<string[]>([])

  useEffect(() => {
    setLocalMode(mode)
  }, [mode])

  useEffect(() => {
    if (!session) return
    void fetchLeaderboard(session.id).then((rows) => setScores(rows as never))
    void fetchUnlockedClues(session.id).then((rows) =>
      setClues(rows.map((r) => String(r.clue_key))),
    )
  }, [session?.id, localMode])

  const observerDemoUrl = useMemo(() => {
    const origin = window.location.origin
    const base = import.meta.env.BASE_URL || '/'
    return `${origin}${base}#/observer/join`
  }, [])

  async function changeMode(next: PresentationMode) {
    setLocalMode(next)
    if (!session) return
    try {
      await setPresentationMode(session.id, next, focusTeam ? { focusTeam } : {})
    } catch {
      // keep local mode if first open before row exists
    }
  }

  return (
    <div className="min-h-dvh bg-[var(--color-ivory)]">
      {!hideControls ? (
        <AppShell
          title="Presentation Mode"
          subtitle={`Teacher-led · ${stageTitle(session?.currentStage)} · rev ${session?.stageRevision ?? 0}`}
          showConnection={false}
          actions={
            <div className="flex flex-wrap gap-2">
              <ConnectionStatus status={sessionSync === 'live' ? syncStatus : sessionSync} />
              {MODES.map((item) => (
                <Button
                  key={item}
                  size="sm"
                  variant={localMode === item ? 'primary' : 'secondary'}
                  onClick={() => void changeMode(item)}
                >
                  {item}
                </Button>
              ))}
              <Button size="sm" variant="ghost" onClick={() => setHideControls(true)}>
                Hide Controls
              </Button>
              <Button size="sm" variant="ghost" onClick={unlockAudio}>
                Enable Audio
              </Button>
              <Button size="sm" variant="ghost" onClick={() => navigate('/teacher/command')}>
                Command
              </Button>
            </div>
          }
        >
          <PresentationStage
            mode={localMode}
            sessionCode={session?.joinCode}
            currentStageLabel={stageTitle(session?.currentStage)}
            observerUrl={observerDemoUrl}
            scores={scores}
            clues={clues}
            focusTeam={focusTeam}
            liveTeams={liveTeams}
          />
        </AppShell>
      ) : (
        <div className="mx-auto flex min-h-dvh max-w-6xl flex-col justify-center px-6 py-8">
          <button
            type="button"
            className="mb-4 self-end text-sm font-semibold text-[var(--color-text-muted)]"
            onClick={() => setHideControls(false)}
          >
            Show Controls
          </button>
          <PresentationStage
            mode={localMode}
            sessionCode={session?.joinCode}
            currentStageLabel={stageTitle(session?.currentStage)}
            observerUrl={observerDemoUrl}
            scores={scores}
            clues={clues}
            focusTeam={focusTeam}
            liveTeams={liveTeams}
          />
        </div>
      )}
    </div>
  )
}

function PresentationStage({
  mode,
  sessionCode,
  currentStageLabel,
  observerUrl,
  scores,
  clues,
  focusTeam,
  liveTeams,
}: {
  mode: PresentationMode
  sessionCode?: string
  currentStageLabel?: string
  observerUrl: string
  scores: Array<{ team_key: string; score: number; name: string }>
  clues: string[]
  focusTeam: TeamKey | null
  liveTeams: ReturnType<typeof useLiveMirror>['teams']
}) {
  if (mode === 'rooms' || mode === 'whiteboard') {
    const keys =
      mode === 'whiteboard' && focusTeam ? [focusTeam] : TEAM_ORDER
    return (
      <div className="aspect-video rounded-[28px] border border-[var(--color-border)] bg-white p-4 shadow-[var(--shadow-soft)]">
        <div className={`grid h-full gap-3 ${keys.length > 1 ? 'md:grid-cols-2' : ''}`}>
          {keys.map((key) => {
            const live = liveTeams.find((t) => t.teamKey === key)
            return (
              <div key={key} className="flex flex-col rounded-[22px] p-4" style={{ background: TEAM_THEMES[key].background }}>
                <p className="text-xl font-extrabold" style={{ color: TEAM_THEMES[key].accent }}>
                  {TEAM_THEMES[key].name}
                </p>
                <p className="mt-1 text-lg text-[var(--color-text-heading)]">{TEAM_THEMES[key].mission}</p>
                <div className="mt-3 flex-1 space-y-2 overflow-y-auto rounded-[16px] bg-white/90 p-3">
                  {(live?.boardItems ?? []).length === 0 ? (
                    <p className="text-sm text-[var(--color-text-muted)]">Live stickies appear here.</p>
                  ) : (
                    (live?.boardItems ?? []).map((item) => (
                      <p
                        key={item.id}
                        className="rounded-[12px] bg-[#FFF3BF] px-3 py-2 text-base font-semibold"
                        data-testid="presentation-sticky"
                      >
                        {item.text}
                      </p>
                    ))
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  if (mode === 'leaderboard' || mode === 'awards') {
    return (
      <div className="aspect-video rounded-[28px] border border-[var(--color-border)] bg-white p-8 shadow-[var(--shadow-soft)]">
        <h2 className="text-4xl font-extrabold text-[var(--color-text-heading)]">
          {mode === 'awards' ? 'Awards' : 'Live Leaderboard'}
        </h2>
        <div className="mt-6 grid gap-3 md:grid-cols-2">
          {(scores.length ? scores : TEAM_ORDER.map((k) => ({ team_key: k, name: TEAM_THEMES[k].name, score: 0 }))).map(
            (row, index) => (
              <div
                key={row.team_key}
                className="rounded-[22px] p-5 text-2xl font-bold"
                style={{
                  background: TEAM_THEMES[row.team_key as keyof typeof TEAM_THEMES]?.background,
                  color: TEAM_THEMES[row.team_key as keyof typeof TEAM_THEMES]?.accent,
                }}
              >
                #{index + 1} {row.name} · {row.score}
              </div>
            ),
          )}
        </div>
      </div>
    )
  }

  if (mode === 'qr') {
    return (
      <div className="flex aspect-video flex-col items-center justify-center gap-4 rounded-[28px] border border-[var(--color-border)] bg-white p-8 shadow-[var(--shadow-soft)]">
        <h2 className="text-4xl font-extrabold">Observers&apos; Evaluation</h2>
        <QRCodeSVG value={observerUrl} size={220} />
        <p className="text-lg text-[var(--color-text-secondary)]">Scan to join securely</p>
      </div>
    )
  }

  if (mode === 'mystery') {
    const solved = clues.length >= 4
    return (
      <div className="flex aspect-video flex-col items-center justify-center gap-4 rounded-[28px] border border-[var(--color-border)] bg-[linear-gradient(180deg,#FFFDF8,#FFF3BF)] p-8 text-center shadow-[var(--shadow-soft)]">
        <SoftTrophy className="h-28 w-28" />
        <h2 className="text-5xl font-extrabold text-[var(--color-text-heading)]">
          {solved ? 'Mystery Solved!' : 'Collecting Clues…'}
        </h2>
        <p className="max-w-3xl text-xl text-[var(--color-text-secondary)]">
          {solved
            ? 'The teacher was putting the trophy in the storage room. Excellent work, detectives!'
            : `${clues.length}/4 clues unlocked`}
        </p>
      </div>
    )
  }

  return (
    <div className="flex aspect-video flex-col justify-center rounded-[28px] border border-[var(--color-border)] bg-white p-10 shadow-[var(--shadow-soft)]">
      <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#8062B9]">
        {DEFAULT_SCHOOL_META.projectName}
      </p>
      <h2 className="mt-3 text-5xl font-extrabold text-[var(--color-text-heading)]">
        {currentStageLabel || DEFAULT_SCHOOL_META.lessonTitle}
      </h2>
      <p className="mt-4 text-2xl text-[var(--color-text-secondary)]">
        Past Progressive · Grade 5 · {sessionCode ? `Code ${sessionCode}` : 'Waiting for session'}
      </p>
      <p className="mt-8 max-w-3xl whitespace-pre-line text-xl leading-relaxed text-[var(--color-text-primary)]">
        {DEFAULT_SCHOOL_META.openingMessage}
      </p>
    </div>
  )
}
