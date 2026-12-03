# Database Schema

PostgreSQL on Supabase. UUID primary keys, session isolation, RLS enabled.

## Core

- `profiles` — auth-linked users and roles
- `lesson_templates` — reusable lesson content/metadata
- `lesson_sessions` — live class instances (`join_code`, `current_stage`, `pace_mode`, `status`)
- `teams` — four teams per session
- `session_participants` — students/observers in a session
- `observer_invitations` — tokenized observer access + evaluation gate

## Collaboration

- `whiteboards`, `whiteboard_sections`, `whiteboard_items`
- `team_signals`
- `mission_completion_events` (unique `idempotency_key`)
- `notifications`
- `presentation_states`

## Evaluation & learning

- `teacher_evaluations`
- `observer_evaluations` (unique per observer participant + team)
- `student_answers`
- `score_transactions`
- `activity_logs`

## Migrations

1. `supabase/migrations/202603220001_init.sql`
2. `supabase/migrations/202603220002_rls.sql`
3. `supabase/seed.sql` (template content only)

Realtime should be enabled for session, team, whiteboard, signal, evaluation, and notification tables in the Supabase dashboard.
