import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import { TEAM_ORDER, TEAM_THEMES, type TeamKey } from '../../lib/teams'
import { isSupabaseConfigured, tryGetSupabase } from '../../lib/supabase'
import { useSessionStore } from '../../store/sessionStore'
import { TeamBadge } from '../../components/teams/TeamBadge'
import type { LessonStageId, SessionStatus } from '../../lib/lesson'

export function StudentJoinPage() {
  const navigate = useNavigate()
  const setSession = useSessionStore((s) => s.setSession)
  const setParticipant = useSessionStore((s) => s.setParticipant)
  const [name, setName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [teamKey, setTeamKey] = useState<TeamKey>('time_detectives')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)

    if (!isSupabaseConfigured) {
      setError('Configure Supabase in .env.local before students can join.')
      return
    }

    setLoading(true)
    try {
      const supabase = tryGetSupabase()!
      const code = joinCode.trim().toUpperCase()

      // Authenticate first so RLS helpers and participant insert work.
      const { data: authData, error: anonError } = await supabase.auth.signInAnonymously({
        options: {
          data: {
            role: 'student',
            display_name: name.trim(),
          },
        },
      })
      if (anonError) throw anonError

      const userId = authData.user?.id
      if (!userId) throw new Error('Could not create anonymous student session.')

      const { data: sessionRows, error: sessionError } = await supabase.rpc(
        'get_session_by_join_code',
        { p_code: code },
      )
      if (sessionError) throw sessionError

      const sessionRow = Array.isArray(sessionRows) ? sessionRows[0] : sessionRows
      if (!sessionRow) throw new Error('Session not found or not open for joining.')

      const { data: teamRows, error: teamError } = await supabase.rpc('get_teams_by_join_code', {
        p_code: code,
      })
      if (teamError) throw teamError

      const teamList = Array.isArray(teamRows) ? teamRows : []
      const teamRow = teamList.find((team) => team.team_key === teamKey)
      if (!teamRow) throw new Error('Team is not available for this session.')

      const { data: participant, error: participantError } = await supabase
        .from('session_participants')
        .insert({
          session_id: sessionRow.id,
          team_id: teamRow.id,
          user_id: userId,
          display_name: name.trim(),
          role: 'student',
          is_online: true,
        })
        .select('*')
        .single()

      if (participantError) throw participantError

      setSession({
        id: sessionRow.id,
        joinCode: sessionRow.join_code,
        title: sessionRow.title,
        status: sessionRow.status as SessionStatus,
        paceMode: sessionRow.pace_mode,
        currentStage: sessionRow.current_stage as LessonStageId,
      })
      setParticipant({
        id: participant.id,
        displayName: participant.display_name,
        role: 'student',
        teamKey,
      })

      navigate('/student/lobby')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join session')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AppShell title="Student Join" subtitle="Enter your name and session code">
      <div className="mx-auto max-w-xl">
        <Card>
          <CardHeader>
            <CardTitle>Join the Detective Agency</CardTitle>
            <p className="text-sm text-[var(--color-text-secondary)]">
              No email required. Your teacher will confirm your team if needed.
            </p>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={onSubmit}>
              <label className="block space-y-1.5 text-sm font-semibold">
                <span>Student Name</span>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Sara"
                  maxLength={40}
                />
              </label>
              <label className="block space-y-1.5 text-sm font-semibold">
                <span>Session Code</span>
                <Input
                  required
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="ABCD12"
                  className="tracking-[0.2em]"
                  maxLength={8}
                />
              </label>
              <div className="space-y-2">
                <p className="text-sm font-semibold">Preferred Team</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {TEAM_ORDER.map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setTeamKey(key)}
                      className="rounded-[18px] border p-3 text-left transition"
                      style={{
                        background: TEAM_THEMES[key].background,
                        borderColor:
                          teamKey === key ? TEAM_THEMES[key].accent : 'var(--color-border)',
                      }}
                    >
                      <TeamBadge teamKey={key} />
                      <p className="mt-2 text-xs text-[var(--color-text-secondary)]">
                        {TEAM_THEMES[key].mission}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
              {error ? (
                <p className="rounded-[16px] bg-[var(--color-error-bg)] px-3 py-2 text-sm text-[#8B3A3A]">
                  {error}
                </p>
              ) : null}
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Joining…' : 'Enter Waiting Lobby'}
              </Button>
            </form>
            <p className="mt-4 text-center text-sm text-[var(--color-text-muted)]">
              <Link to="/" className="font-semibold text-[#8062B9]">
                Back to home
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  )
}
