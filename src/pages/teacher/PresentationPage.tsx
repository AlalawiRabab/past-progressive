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
  'slides',
  'rooms',
  'whiteboard',
  'leaderboard',
  'impact',
  'qr',
  'mystery',
  'awards',
  'hidden',
]

export function PresentationPage() {
  const navigate = useNavigate()
  const session = useSessionStore((s) => s.session)
  const { syncStatus: sessionSync } = useSessionRealtime(session?.id)
  const { mode, focusTeam, payload, syncStatus } = usePresentationRealtime(session?.id)
  const { teams: liveTeams } = useLiveMirror(session?.id)
  const [localMode, setLocalMode] = useState<PresentationMode>('lesson')
  const [hideControls, setHideControls] = useState(false)
  const [scores, setScores] = useState<Array<{ team_key: string; score: number; name: string }>>([])
  const [clues, setClues] = useState<string[]>([])
  const showStudentNames = payload.showStudentNames !== false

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
      await setPresentationMode(session.id, next, {
        ...(focusTeam ? { focusTeam } : {}),
        showStudentNames,
      })
    } catch {
      // keep local mode if first open before row exists
    }
  }

  async function toggleNames() {
    if (!session) return
    const next = !showStudentNames
    await setPresentationMode(session.id, localMode, { showStudentNames: next })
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
              <Button size="sm" variant="secondary" onClick={() => void toggleNames()}>
                {showStudentNames ? 'Hide Student Names' : 'Show Student Names'}
              </Button>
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
            payload={payload}
            showStudentNames={showStudentNames}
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
            payload={payload}
            showStudentNames={showStudentNames}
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
  payload,
  showStudentNames,
}: {
  mode: PresentationMode
  sessionCode?: string
  currentStageLabel?: string
  observerUrl: string
  scores: Array<{ team_key: string; score: number; name: string }>
  clues: string[]
  focusTeam: TeamKey | null
  liveTeams: ReturnType<typeof useLiveMirror>['teams']
  payload: Record<string, unknown>
  showStudentNames: boolean
}) {
  if (mode === 'hidden') {
    return (
      <div className="flex aspect-video items-center justify-center rounded-[28px] bg-[#1b1b1b] text-2xl font-bold text-white">
        Presentation hidden
      </div>
    )
  }

  if (mode === 'slides') {
    const slides = (Array.isArray(payload.slides) ? payload.slides : []) as Array<{
      id: string
      title: string
      url: string
      mimeType?: string | null
    }>
    const slideIndex = Number(payload.slideIndex ?? 0)
    const slide = slides[Math.min(Math.max(0, slideIndex), Math.max(0, slides.length - 1))]
    return (
      <div className="flex aspect-video flex-col rounded-[28px] border border-[var(--color-border)] bg-black p-3 shadow-[var(--shadow-soft)]">
        {slide ? (
          slide.mimeType === 'application/pdf' || /\.pdf$/i.test(slide.url) ? (
            <iframe title={slide.title} src={slide.url} className="h-full w-full rounded-[20px] bg-white" />
          ) : (
            <img src={slide.url} alt={slide.title} className="h-full w-full rounded-[20px] object-contain" />
          )
        ) : (
          <p className="m-auto text-xl text-white">Waiting for slides from Command Center…</p>
        )}
      </div>
    )
  }

  if (mode === 'impact') {
    const pre = payload.preAvg
    const post = payload.postAvg
    const growth = payload.growth
    return (
      <div className="aspect-video rounded-[28px] border border-[var(--color-border)] bg-white p-8 shadow-[var(--shadow-soft)]">
        <h2 className="text-4xl font-extrabold text-[var(--color-text-heading)]">Learning Impact</h2>
        <p className="mt-2 text-lg text-[var(--color-text-secondary)]">
          Aggregate results only — no individual grades or wrong answers.
        </p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <div className="rounded-[22px] bg-[var(--color-cream)] p-5 text-center">
            <p className="text-sm font-bold uppercase tracking-wide text-[var(--color-text-muted)]">Pre average</p>
            <p className="text-4xl font-extrabold">{typeof pre === 'number' ? `${pre.toFixed(0)}%` : '—'}</p>
          </div>
          <div className="rounded-[22px] bg-[var(--color-cream)] p-5 text-center">
            <p className="text-sm font-bold uppercase tracking-wide text-[var(--color-text-muted)]">Post average</p>
            <p className="text-4xl font-extrabold">{typeof post === 'number' ? `${post.toFixed(0)}%` : '—'}</p>
          </div>
          <div className="rounded-[22px] bg-[var(--color-cream)] p-5 text-center">
            <p className="text-sm font-bold uppercase tracking-wide text-[var(--color-text-muted)]">Growth</p>
            <p className="text-4xl font-extrabold">
              {typeof growth === 'number' ? `${growth.toFixed(1)} pp` : '—'}
            </p>
          </div>
        </div>
      </div>
    )
  }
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
                {showStudentNames && (live?.memberNames?.length ?? 0) > 0 ? (
                  <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                    {live?.memberNames.join(', ')}
                  </p>
                ) : null}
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
                        {/* Public board: text only — never correctness or personal grades */}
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
                #{index + 1} {row.name}
                {/* Team score only — never individual student grades */}
                {' · '}
                {row.score}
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
