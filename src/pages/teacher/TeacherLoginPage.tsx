import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import { isSupabaseConfigured, tryGetSupabase } from '../../lib/supabase'
import { useSessionStore } from '../../store/sessionStore'

export function TeacherLoginPage() {
  const navigate = useNavigate()
  const setParticipant = useSessionStore((s) => s.setParticipant)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    if (!isSupabaseConfigured) {
      setError('Configure Supabase in .env.local before teacher login.')
      return
    }

    // Read from the live DOM/FormData so browser autofill (and Playwright Chromium)
    // cannot desync from React controlled state and submit empty/stale credentials.
    const formData = new FormData(event.currentTarget)
    const nextEmail = String(formData.get('email') ?? '').trim()
    const nextPassword = String(formData.get('password') ?? '')
    setEmail(nextEmail)
    setPassword(nextPassword)

    if (!nextEmail || !nextPassword) {
      setError('Email and password are required.')
      return
    }

    setLoading(true)
    try {
      const supabase = tryGetSupabase()!
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: nextEmail,
        password: nextPassword,
      })
      if (authError) throw authError

      const user = data.user
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role, display_name')
        .eq('id', user.id)
        .maybeSingle()

      if (profileError) throw profileError
      if (!profile || profile.role !== 'teacher') {
        await supabase.auth.signOut()
        throw new Error('This account is not authorized as a teacher.')
      }

      setParticipant({
        id: user.id,
        displayName: profile.display_name ?? nextEmail,
        role: 'teacher',
      })
      navigate('/teacher')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AppShell title="Teacher Login" subtitle="Secure access to the Command Center">
      <div className="mx-auto max-w-md">
        <Card>
          <CardHeader>
            <CardTitle>Welcome, Detective Lead</CardTitle>
            <p className="text-sm text-[var(--color-text-secondary)]">
              Sign in with your Supabase Auth teacher account.
            </p>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={onSubmit}>
              <label className="block space-y-1.5 text-sm font-semibold">
                <span>Email</span>
                <Input
                  name="email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onInput={(e) => setEmail((e.target as HTMLInputElement).value)}
                  placeholder="teacher@school.edu"
                />
              </label>
              <label className="block space-y-1.5 text-sm font-semibold">
                <span>Password</span>
                <Input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onInput={(e) => setPassword((e.target as HTMLInputElement).value)}
                  placeholder="••••••••"
                />
              </label>
              {error ? (
                <p className="rounded-[16px] bg-[var(--color-error-bg)] px-3 py-2 text-sm text-[#8B3A3A]">
                  {error}
                </p>
              ) : null}
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Signing in…' : 'Sign In'}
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
