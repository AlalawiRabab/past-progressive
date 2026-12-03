import { Link } from 'react-router-dom'
import { AppShell } from '../../components/layout/AppShell'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'

export function TeacherPlaceholderPage({ title }: { title: string }) {
  return (
    <AppShell title={title}>
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-[var(--color-text-secondary)]">
          <p>
            This module is scaffolded in the teacher navigation and will be completed in the
            matching implementation phase with live Supabase data — not mock production values.
          </p>
          <Link className="font-semibold text-[#8062B9]" to="/teacher">
            Back to dashboard
          </Link>
        </CardContent>
      </Card>
    </AppShell>
  )
}
