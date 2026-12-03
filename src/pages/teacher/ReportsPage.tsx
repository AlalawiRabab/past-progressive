import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { DEFAULT_SCHOOL_META } from '../../lib/lesson'
import { useSessionStore } from '../../store/sessionStore'
import { fetchLearningImpact } from '../../services/assessments'
import { fetchLiveTeamStates } from '../../services/mirror'

export function ReportsPage() {
  const navigate = useNavigate()
  const session = useSessionStore((s) => s.session)
  const [report, setReport] = useState<string>('')
  const [status, setStatus] = useState<string | null>(null)

  async function buildReport(anonymous = false) {
    if (!session) return
    setStatus(null)
    try {
      const [impact, teams] = await Promise.all([
        fetchLearningImpact(session.id),
        fetchLiveTeamStates(session.id),
      ])
      const lines = [
        `${DEFAULT_SCHOOL_META.projectName}`,
        `Lesson: ${session.title}`,
        `School: ${DEFAULT_SCHOOL_META.schoolNameAr}`,
        `Teacher: ${DEFAULT_SCHOOL_META.teacherNameEn} / ${DEFAULT_SCHOOL_META.teacherNameAr}`,
        `Principal: ${DEFAULT_SCHOOL_META.principalNameAr}`,
        `Session code: ${session.joinCode}`,
        `Date: ${new Date().toLocaleString()}`,
        '',
        '--- Learning Impact ---',
        `Registered students: ${impact.registered}`,
        `Online: ${impact.online}`,
        `Pre average: ${impact.preAvg ?? 'n/a'}`,
        `Post average: ${impact.postAvg ?? 'n/a'}`,
        `Growth (paired): ${impact.growth ?? 'n/a'}`,
        `Need support count: ${impact.needsSupport.length}`,
        `Whiteboard items: ${impact.boardItems}`,
        '',
        '--- Teams ---',
        ...teams.map(
          (t) =>
            `${t.name}: status=${t.missionStatus}, score=${t.score}, board=${t.boardItemCount}, completed=${t.completedAt ?? 'no'}`,
        ),
      ]
      if (anonymous) {
        lines.push('', 'Student names omitted (anonymous export).')
      }
      setReport(lines.join('\n'))
      setStatus('Report generated. Copy or download as text.')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Report failed')
    }
  }

  function download() {
    const blob = new Blob([report], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `eda-report-${session?.joinCode ?? 'session'}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (!session) {
    return (
      <AppShell title="Reports">
        <Button onClick={() => navigate('/teacher')}>Dashboard</Button>
      </AppShell>
    )
  }

  return (
    <AppShell title="Lesson Reports" subtitle={session.title}>
      <div className="mb-4 flex flex-wrap gap-2">
        <Button onClick={() => void buildReport(false)}>Full Summary</Button>
        <Button variant="secondary" onClick={() => void buildReport(true)}>
          Anonymous Summary
        </Button>
        <Button variant="secondary" disabled={!report} onClick={download}>
          Download TXT
        </Button>
      </div>
      {status ? (
        <p className="mb-4 rounded-[16px] bg-[var(--color-info-bg)] px-3 py-2 text-sm text-[#24577A]">
          {status}
        </p>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>Report Preview</CardTitle>
        </CardHeader>
        <CardContent>
          <pre className="whitespace-pre-wrap rounded-[16px] bg-[var(--color-cream)] p-4 text-sm">
            {report || 'Generate a report to preview evidence for the practical lesson.'}
          </pre>
        </CardContent>
      </Card>
    </AppShell>
  )
}
