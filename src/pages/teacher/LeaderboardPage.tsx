import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { TeamBadge } from '../../components/teams/TeamBadge'
import { TEAM_THEMES, type TeamKey } from '../../lib/teams'
import { useSessionStore } from '../../store/sessionStore'
import { adjustTeamScore, fetchLeaderboard } from '../../services/scoring'
import { tryGetSupabase } from '../../lib/supabase'
import { createUniqueChannel, safeRemoveChannel } from '../../lib/realtime'

interface Row {
  team_key: string
  name: string
  score: number
  mission_status: string
}

export function LeaderboardPage() {
  const navigate = useNavigate()
  const session = useSessionStore((s) => s.session)
  const [rows, setRows] = useState<Row[]>([])
  const [status, setStatus] = useState<string | null>(null)
  const [hideRanks, setHideRanks] = useState(false)

  async function refresh() {
    if (!session) return
    setRows((await fetchLeaderboard(session.id)) as Row[])
  }

  useEffect(() => {
    void refresh()
    const supabase = tryGetSupabase()
    if (!session || !supabase) return
    const channel = createUniqueChannel(supabase, `leaderboard:${session.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'teams', filter: `session_id=eq.${session.id}` },
        () => void refresh(),
      )
      .subscribe()
    return () => {
      void safeRemoveChannel(supabase, channel)
    }
  }, [session?.id])

  async function bump(teamKey: TeamKey, delta: number) {
    if (!session) return
    try {
      await adjustTeamScore({
        sessionId: session.id,
        teamKey,
        delta,
        reason: delta > 0 ? 'Teacher bonus points' : 'Teacher adjustment',
      })
      setStatus(`Updated ${teamKey} by ${delta}`)
      await refresh()
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Score update failed')
    }
  }

  if (!session) {
    return (
      <AppShell title="Leaderboard">
        <Button onClick={() => navigate('/teacher')}>Dashboard</Button>
      </AppShell>
    )
  }

  return (
    <AppShell
      title="Live Leaderboard"
      subtitle={session.title}
      actions={
        <Button size="sm" variant="secondary" onClick={() => setHideRanks((v) => !v)}>
          {hideRanks ? 'Show Ranks' : 'Hide Ranks'}
        </Button>
      }
    >
      {status ? (
        <p className="mb-4 rounded-[16px] bg-[var(--color-info-bg)] px-3 py-2 text-sm text-[#24577A]">
          {status}
        </p>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        {rows.map((row, index) => {
          const key = row.team_key as TeamKey
          const theme = TEAM_THEMES[key]
          return (
            <Card key={key} style={{ background: theme.background }}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <TeamBadge teamKey={key} />
                  <span className="text-sm font-bold" style={{ color: theme.accent }}>
                    {hideRanks ? '—' : `#${index + 1}`}
                  </span>
                </div>
                <CardTitle className="pt-2">{row.score} pts</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-sm text-[var(--color-text-secondary)]">
                  Status: {row.mission_status}
                </p>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => void bump(key, 5)}>
                    +5
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => void bump(key, -1)}>
                    -1
                  </Button>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </AppShell>
  )
}
