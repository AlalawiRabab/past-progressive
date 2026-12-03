import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { TEAM_ORDER, TEAM_THEMES } from '../../lib/teams'
import { DEFAULT_SCHOOL_META } from '../../lib/lesson'
import { useSessionStore } from '../../store/sessionStore'
import { SoftTrophy } from '../../components/brand/SoftIllustrations'
import { unlockAudio } from '../../lib/audio'
import { usePresentationRealtime } from '../../hooks/usePresentationRealtime'
import { setPresentationMode, type PresentationMode } from '../../services/presentation'
import { fetchLeaderboard } from '../../services/scoring'
import { fetchUnlockedClues } from '../../services/missions'

const MODES: PresentationMode[] = ['lesson', 'rooms', 'leaderboard', 'qr', 'mystery', 'awards']

export function PresentationPage() {
  const navigate = useNavigate()
  const session = useSessionStore((s) => s.session)
  const { mode, connected } = usePresentationRealtime(session?.id)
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
      await setPresentationMode(session.id, next)
    } catch {
      // presentation table may be empty on first open; keep local mode
    }
  }

  return (
    <div className="min-h-dvh bg-[var(--color-ivory)]">
      {!hideControls ? (
        <AppShell
          title="Presentation Mode"
          subtitle={`16:9 · ${connected ? 'Synced' : 'Local'} · Teams screen share`}
          showConnection={false}
          actions={
            <div className="flex flex-wrap gap-2">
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
            observerUrl={observerDemoUrl}
            scores={scores}
            clues={clues}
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
            observerUrl={observerDemoUrl}
            scores={scores}
            clues={clues}
          />
        </div>
      )}
    </div>
  )
}

function PresentationStage({
  mode,
  sessionCode,
  observerUrl,
  scores,
  clues,
}: {
  mode: PresentationMode
  sessionCode?: string
  observerUrl: string
  scores: Array<{ team_key: string; score: number; name: string }>
  clues: string[]
}) {
  if (mode === 'rooms') {
    return (
      <div className="aspect-video rounded-[28px] border border-[var(--color-border)] bg-white p-4 shadow-[var(--shadow-soft)]">
        <div className="grid h-full gap-3 md:grid-cols-2">
          {TEAM_ORDER.map((key) => (
            <div key={key} className="rounded-[22px] p-4" style={{ background: TEAM_THEMES[key].background }}>
              <p className="text-xl font-extrabold" style={{ color: TEAM_THEMES[key].accent }}>
                {TEAM_THEMES[key].name}
              </p>
              <p className="mt-2 text-lg text-[var(--color-text-heading)]">{TEAM_THEMES[key].mission}</p>
            </div>
          ))}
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
        <h2 className="text-4xl font-extrabold">Observers' Evaluation</h2>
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
        {DEFAULT_SCHOOL_META.lessonTitle}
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
