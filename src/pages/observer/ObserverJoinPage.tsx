import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import { isSupabaseConfigured, tryGetSupabase } from '../../lib/supabase'
import { useSessionStore } from '../../store/sessionStore'
import type { LessonStageId, SessionStatus } from '../../lib/lesson'

export function ObserverJoinPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const setSession = useSessionStore((s) => s.setSession)
  const setParticipant = useSessionStore((s) => s.setParticipant)
  const [token, setToken] = useState(params.get('token') ?? '')
  const [name, setName] = useState('')
  const [title, setTitle] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)

    if (!isSupabaseConfigured) {
      setError('Configure Supabase in .env.local before observers can join.')
      return
    }

    setLoading(true)
    try {
      const supabase = tryGetSupabase()!
      const inviteToken = token.trim()
      const displayName = name.trim() || 'Observer'

      const { data: authData, error: anonError } = await supabase.auth.signInAnonymously({
        options: {
          data: {
            role: 'observer',
            display_name: displayName,
          },
        },
      })
      if (anonError) throw anonError

      const userId = authData.user?.id
      if (!userId) throw new Error('Could not create observer session.')

      const { data: sessionRows, error: sessionError } = await supabase.rpc(
        'get_session_by_observer_token',
        { p_token: inviteToken },
      )
      if (sessionError) throw sessionError

      const sessionRow = Array.isArray(sessionRows) ? sessionRows[0] : sessionRows
      if (!sessionRow) throw new Error('Invitation is invalid or closed.')

      const { data: participant, error: participantError } = await supabase
        .from('session_participants')
        .insert({
          session_id: sessionRow.id,
          user_id: userId,
          display_name: displayName,
          role: 'observer',
          student_role: title.trim() || null,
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
        displayName,
        role: 'observer',
        studentRole: title.trim() || undefined,
      })

      navigate(`/observer/session/${sessionRow.id}?token=${encodeURIComponent(inviteToken)}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join as observer')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AppShell title="Observers' Evaluation" subtitle="Secure invitation access">
      <div className="mx-auto max-w-md">
        <Card>
          <CardHeader>
            <CardTitle>Join as Observer</CardTitle>
            <p className="text-sm text-[var(--color-text-secondary)]">
              Name and title are optional. You can view approved team work and submit
              evaluations.
            </p>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={onSubmit}>
              <label className="block space-y-1.5 text-sm font-semibold">
                <span>Invitation Token</span>
                <Input
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste invite token"
                />
              </label>
              <label className="block space-y-1.5 text-sm font-semibold">
                <span>Name (optional)</span>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="ليلى" />
              </label>
              <label className="block space-y-1.5 text-sm font-semibold">
                <span>Role / Title (optional)</span>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Supervisor / Principal"
                />
              </label>
              {error ? (
                <p className="rounded-[16px] bg-[var(--color-error-bg)] px-3 py-2 text-sm text-[#8B3A3A]">
                  {error}
                </p>
              ) : null}
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Entering…' : 'Enter Observer Portal'}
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
