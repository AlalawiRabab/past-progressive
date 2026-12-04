import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { useSessionStore } from '../../store/sessionStore'
import { fetchLearningImpact } from '../../services/assessments'

export function LearningImpactPage() {
  const navigate = useNavigate()
  const session = useSessionStore((s) => s.session)
  const [data, setData] = useState<Awaited<ReturnType<typeof fetchLearningImpact>> | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!session) return
    void fetchLearningImpact(session.id)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load analytics'))
  }, [session])

  if (!session) {
    return (
      <AppShell title="Learning Impact">
        <Button onClick={() => navigate('/teacher')}>Dashboard</Button>
      </AppShell>
    )
  }

  const chart = [
    { name: 'Pre', value: data?.preAvg ?? 0 },
    { name: 'Post', value: data?.postAvg ?? 0 },
  ]

  return (
    <AppShell title="Learning Impact Dashboard" subtitle={session.title}>
      {error ? (
        <p className="mb-4 rounded-[16px] bg-[var(--color-warning-bg)] px-3 py-2 text-sm text-[#7A5B00]">
          {error}. Apply migration `APPLY_004_ONLY.sql` if assessment tables are missing.
        </p>
      ) : null}

      {!data ? (
        <Card>
          <CardContent className="pt-5 text-sm text-[var(--color-text-muted)]">
            Loading analytics… or empty state until assessments are submitted.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Participation</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-sm">
              <Metric label="Registered" value={data.registered} />
              <Metric label="Online now" value={data.online} />
              <Metric label="Board items" value={data.boardItems} />
              <Metric label="Submissions" value={data.submissions} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Mastery</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-sm">
              <Metric
                label="Pre average"
                value={data.preAvg == null ? '—' : `${data.preAvg.toFixed(0)}%`}
              />
              <Metric
                label="Post average"
                value={data.postAvg == null ? '—' : `${data.postAvg.toFixed(0)}%`}
              />
              <Metric label="Mastered pre" value={data.masteryPre} />
              <Metric label="Mastered post" value={data.masteryPost} />
              <Metric
                label="Growth (paired)"
                value={data.growth == null ? '—' : `${data.growth.toFixed(1)} pp`}
              />
              <Metric label="Need support" value={data.needsSupport.length} />
              <Metric label="Matched students" value={data.matchedParticipants ?? 0} />
            </CardContent>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Students needing support (teacher private)</CardTitle>
            </CardHeader>
            <CardContent className="text-sm">
              {(data.needsSupportNames ?? []).length === 0 ? (
                <p className="text-[var(--color-text-muted)]">No Data Yet</p>
              ) : (
                <ul className="list-disc space-y-1 pl-5">
                  {(data.needsSupportNames ?? []).map((name) => (
                    <li key={name}>{name}</li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Paired pre → post (real names)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {(data.pairedStudents ?? []).length === 0 ? (
                <p className="text-[var(--color-text-muted)]">No Data Yet</p>
              ) : (
                (data.pairedStudents ?? []).map((row) => (
                  <p key={row.participantId}>
                    <strong>{row.displayName}</strong> · pre {row.pre.toFixed(0)}% → post{' '}
                    {row.post.toFixed(0)}% ({row.growth >= 0 ? '+' : ''}
                    {row.growth.toFixed(1)} pp)
                  </p>
                ))
              )}
            </CardContent>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Before / After</CardTitle>
            </CardHeader>
            <CardContent className="h-72">
              {data.preAvg == null && data.postAvg == null ? (
                <p className="text-sm text-[var(--color-text-muted)]">
                  Empty state: no comparable pre/post results yet.
                </p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8E4F2" />
                    <XAxis dataKey="name" />
                    <YAxis domain={[0, 100]} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#DCCFFB" radius={[12, 12, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </AppShell>
  )
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-[16px] bg-[var(--color-cream)] p-3">
      <p className="text-[var(--color-text-muted)]">{label}</p>
      <p className="text-xl font-extrabold text-[var(--color-text-heading)]">{value}</p>
    </div>
  )
}
