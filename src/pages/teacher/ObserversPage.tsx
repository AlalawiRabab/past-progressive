import { useMemo, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { useSessionStore } from '../../store/sessionStore'
import { tryGetSupabase } from '../../lib/supabase'

function randomToken() {
  return crypto.randomUUID().replace(/-/g, '')
}

export function ObserversPage() {
  const navigate = useNavigate()
  const session = useSessionStore((s) => s.session)
  const [token, setToken] = useState<string | null>(null)
  const [evaluationOpen, setEvaluationOpen] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const observerUrl = useMemo(() => {
    if (!token) return ''
    const origin = window.location.origin
    const base = import.meta.env.BASE_URL || '/'
    return `${origin}${base}#/observer/join?token=${token}`
  }, [token])

  async function createInvite() {
    if (!session) return
    setBusy(true)
    setStatus(null)
    try {
      const supabase = tryGetSupabase()
      if (!supabase) throw new Error('Supabase is not configured.')
      const nextToken = randomToken()
      const { error } = await supabase.from('observer_invitations').insert({
        session_id: session.id,
        token: nextToken,
        label: 'Lesson observers',
        is_active: true,
        evaluation_open: false,
      })
      if (error) throw error
      setToken(nextToken)
      setEvaluationOpen(false)
      setStatus('Observer invitation created.')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not create invitation')
    } finally {
      setBusy(false)
    }
  }

  async function setEvaluation(open: boolean) {
    if (!session || !token) return
    setBusy(true)
    try {
      const supabase = tryGetSupabase()
      if (!supabase) throw new Error('Supabase is not configured.')
      const { error } = await supabase
        .from('observer_invitations')
        .update({ evaluation_open: open })
        .eq('session_id', session.id)
        .eq('token', token)
      if (error) throw error
      setEvaluationOpen(open)
      setStatus(open ? 'Observer evaluation opened.' : 'Observer evaluation closed.')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not update evaluation state')
    } finally {
      setBusy(false)
    }
  }

  async function copyLink() {
    if (!observerUrl) return
    await navigator.clipboard.writeText(observerUrl)
    setStatus('Observer link copied.')
  }

  if (!session) {
    return (
      <AppShell title="Observer Evaluation">
        <Card>
          <CardContent className="space-y-3 pt-5">
            <p>No active session.</p>
            <Button onClick={() => navigate('/teacher')}>Dashboard</Button>
          </CardContent>
        </Card>
      </AppShell>
    )
  }

  return (
    <AppShell title="Observer Evaluation Control" subtitle={`Session ${session.joinCode}`}>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Invitation & QR</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy} onClick={createInvite}>
                Generate Invitation
              </Button>
              <Button variant="secondary" disabled={!token} onClick={copyLink}>
                Copy Observer Link
              </Button>
              <Button
                variant="secondary"
                disabled={!token || busy}
                onClick={() => setEvaluation(!evaluationOpen)}
              >
                {evaluationOpen ? 'Close Evaluation' : 'Open Evaluation'}
              </Button>
            </div>
            {status ? (
              <p className="rounded-[16px] bg-[var(--color-info-bg)] px-3 py-2 text-sm text-[#24577A]">
                {status}
              </p>
            ) : null}
            {token ? (
              <div className="space-y-3">
                <p className="break-all rounded-[16px] bg-[var(--color-cream)] p-3 text-xs">
                  {observerUrl}
                </p>
                <div className="inline-flex rounded-[24px] bg-white p-4 shadow-[var(--shadow-card)]">
                  <QRCodeSVG value={observerUrl} size={180} bgColor="#FFFFFF" fgColor="#2F2A45" />
                </div>
                <p className="text-sm text-[var(--color-text-secondary)]">
                  Evaluation is {evaluationOpen ? 'open' : 'closed'} for this invitation.
                </p>
              </div>
            ) : (
              <p className="text-sm text-[var(--color-text-secondary)]">
                Generate an invitation to create a shareable link and QR code for Teams.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Controls</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-[var(--color-text-secondary)]">
            <p>• Observers can view approved team output only.</p>
            <p>• Duplicate team evaluations from the same invitation are blocked server-side.</p>
            <p>• Closing evaluation must reject new submissions via RLS / RPC.</p>
            <p>• Teacher-only mode remains default until you merge observer scores.</p>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  )
}
