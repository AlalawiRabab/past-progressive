# English Detective Agency — The Mystery of Yesterday

Interactive multi-user learning platform for a Grade 5 Past Progressive lesson (Storyline + Escape Room + Live Classroom Command Center).

## Live site

**https://alalawirabab.github.io/past-progressive/**

| Role | Entry |
|------|-------|
| Teacher | https://alalawirabab.github.io/past-progressive/#/teacher/login |
| Student | https://alalawirabab.github.io/past-progressive/#/student/join |
| Observer | https://alalawirabab.github.io/past-progressive/#/observer/join (or QR from teacher) |

## Stack

React · TypeScript · Vite · Tailwind CSS · Framer Motion · Lucide · Supabase (Auth, Postgres, Realtime, Storage, Edge Functions) · Recharts · Playwright · PWA · GitHub Pages

## Quick start

```bash
npm install
cp .env.example .env.local
# fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```

Open the printed local URL. Routing uses `HashRouter` for GitHub Pages.

## Supabase setup (required)

1. Create a **dedicated** Supabase project for this platform.
2. In Authentication → Providers, enable **Anonymous** sign-in (students/observers).
3. Run migrations in order from `supabase/migrations/` in the SQL editor.
4. Optionally run `supabase/seed.sql` for the default lesson template.
5. Create a teacher user in Auth, then sign in at `#/teacher/login`.
6. Put only the **anon/publishable** key in `.env.local`. Never put the service role key in the frontend or GitHub client secrets that ship to the browser.

## Roles

- **Teacher** — email/password Auth, session control, evaluation, presentation.
- **Student** — name + session code (+ preferred team), anonymous auth.
- **Observer** — invitation token / QR, view approved work, submit evaluations.

## Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Local development |
| `npm run build` | Typecheck + production build |
| `npm run preview` | Preview production build |
| `npm run lint` | Oxlint |
| `npm run test:e2e` | Playwright (after browsers install) |

## Docs

- `IMPLEMENTATION_PLAN.md` — phased delivery status
- `DESIGN_SYSTEM.md` — light pastel identity
- `DATABASE_SCHEMA.md` — tables and relationships
- `SECURITY.md` — RLS and secrets rules
- `DEPLOYMENT_GUIDE.md` — GitHub Pages + Teams usage
- `TEACHER_USER_GUIDE.md` — classroom runbook
- `TESTING_CHECKLIST.md` — acceptance criteria

## Default lesson metadata (editable later in admin)

School: الابتدائية السابعة والعشرون بعد المائة  
Teacher: Rabab Alalawi / رباب العلوي  
Lesson: The Mystery of Yesterday · Past Progressive · 45 minutes · 4 teams
