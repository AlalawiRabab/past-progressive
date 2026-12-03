import { AppShell } from '../components/layout/AppShell'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'

export function SetupRequiredPage() {
  return (
    <AppShell title="Supabase Setup Required">
      <Card className="mx-auto max-w-2xl">
        <CardHeader>
          <CardTitle>Connect your project database</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm leading-relaxed text-[var(--color-text-secondary)]">
          <ol className="list-decimal space-y-2 pl-5">
            <li>Create a new Supabase project dedicated to English Detective Agency.</li>
            <li>
              Copy <code>.env.example</code> to <code>.env.local</code>.
            </li>
            <li>
              Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>.
            </li>
            <li>
              Run SQL files in <code>supabase/migrations/</code> inside the Supabase SQL editor
              (in order).
            </li>
            <li>Enable Anonymous Sign-ins for students and observers.</li>
            <li>Create the teacher Auth user, then sign in from /teacher/login.</li>
          </ol>
          <p className="rounded-[16px] bg-[var(--color-warning-bg)] p-3 text-[#7A5B00]">
            Never put the Service Role key in the frontend or GitHub Pages build.
          </p>
        </CardContent>
      </Card>
    </AppShell>
  )
}
