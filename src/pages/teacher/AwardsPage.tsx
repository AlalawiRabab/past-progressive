import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { TEAM_ORDER, TEAM_THEMES } from '../../lib/teams'
import { useSessionStore } from '../../store/sessionStore'
import { tryGetSupabase } from '../../lib/supabase'

interface BadgeRow {
  id: string
  slug: string
  title: string
  kind: 'individual' | 'team'
}

export function AwardsPage() {
  const navigate = useNavigate()
  const session = useSessionStore((s) => s.session)
  const [badges, setBadges] = useState<BadgeRow[]>([])
  const [status, setStatus] = useState<string | null>(null)

  useEffect(() => {
    const supabase = tryGetSupabase()
    if (!supabase) return
    void supabase
      .from('badges')
      .select('*')
      .then(({ data, error }) => {
        if (error) setStatus(error.message)
        else setBadges((data as BadgeRow[]) ?? [])
      })
  }, [])

  async function awardTeam(teamKey: string, badgeId: string) {
    if (!session) return
    const supabase = tryGetSupabase()
    if (!supabase) return
    const { error } = await supabase.from('team_awards').upsert(
      {
        session_id: session.id,
        team_key: teamKey,
        badge_id: badgeId,
        is_published: false,
      },
      { onConflict: 'session_id,team_key,badge_id' },
    )
    setStatus(error ? error.message : `Award saved for ${teamKey} (draft until publish).`)
  }

  async function publishAll() {
    if (!session) return
    const supabase = tryGetSupabase()
    if (!supabase) return
    const { error } = await supabase
      .from('team_awards')
      .update({ is_published: true })
      .eq('session_id', session.id)
    setStatus(error ? error.message : 'Awards published.')
  }

  if (!session) {
    return (
      <AppShell title="Awards">
        <Button onClick={() => navigate('/teacher')}>Dashboard</Button>
      </AppShell>
    )
  }

  const teamBadges = badges.filter((b) => b.kind === 'team')

  return (
    <AppShell title="Digital Badges & Awards" subtitle={session.title}>
      <div className="mb-4 flex gap-2">
        <Button onClick={() => void publishAll()}>Publish Awards</Button>
        <Button variant="secondary" onClick={() => navigate('/teacher/presentation')}>
          Present Awards
        </Button>
      </div>
      {status ? (
        <p className="mb-4 rounded-[16px] bg-[var(--color-info-bg)] px-3 py-2 text-sm text-[#24577A]">
          {status}
        </p>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        {TEAM_ORDER.map((teamKey) => (
          <Card key={teamKey} style={{ background: TEAM_THEMES[teamKey].background }}>
            <CardHeader>
              <CardTitle style={{ color: TEAM_THEMES[teamKey].accent }}>
                {TEAM_THEMES[teamKey].name}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {teamBadges.map((badge) => (
                <Button
                  key={badge.id}
                  size="sm"
                  variant="secondary"
                  onClick={() => void awardTeam(teamKey, badge.id)}
                >
                  {badge.title}
                </Button>
              ))}
              {!teamBadges.length ? (
                <p className="text-sm text-[var(--color-text-secondary)]">
                  Apply APPLY_004_ONLY.sql to seed badges.
                </p>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>
    </AppShell>
  )
}
