# DATABASE_MIGRATION_PLAN — V2

## Rules

- Do **not** re-run `RUN_ALL.sql`, `APPLY_004`, or `APPLY_006`
- Do **not** replace the database or change the teacher account
- New changes only via next migration number + `APPLY_007_ONLY.sql`

## Already applied (assumed from prior classroom work)

| Artifact | Purpose |
|----------|---------|
| Init + RLS | Core schema |
| APPLY_004 / timers_assessments | Timers, assessments |
| APPLY_005 / realtime_ensure | Realtime publication |
| APPLY_006 / whiteboard_ensure | `ensure_session_whiteboard` |

**Verify in Supabase SQL editor before applying 007:**

```sql
select proname from pg_proc where proname = 'ensure_session_whiteboard';
select tablename from pg_publication_tables
where pubname = 'supabase_realtime' and tablename in ('whiteboard_items','presentation_states');
```

## Migration 007 — Team isolation & server locks

**File:** `supabase/migrations/202603250001_team_isolation_and_locks.sql`  
**Apply:** `supabase/APPLY_007_ONLY.sql` (same body)

### Why

Students currently SELECT/INSERT any team’s `whiteboard_items`. Section locks are client-only.

### Affected objects

- New helpers: `student_team_id`, `is_team_member`, `whiteboard_team_is_locked`, `can_write_whiteboard_team`
- Policies on `whiteboard_items` (select/insert/update)
- Policies on `team_signals` / `mission_completion_events` (team-scoped for students)
- Optional column `whiteboard_sections.is_frozen` (freeze editing without implying “hidden”)

### Data impact

- **No data deletion**
- Existing rows unchanged
- After apply, students only read/write their `team_id`
- Teacher continues full access via `is_session_teacher`

### Manual steps for teacher

1. Open Supabase SQL → paste `APPLY_007_ONLY.sql` → Run
2. Confirm success / `NOTIFY pgrst`
3. Retest student API isolation

## Migration 008 — Lesson Content Studio

**File:** `supabase/migrations/202603260001_lesson_content_studio.sql`  
**Apply:** `supabase/APPLY_008_ONLY.sql`

### Why

Separate educational content (draft/publish/media) from React code so the teacher can update story, missions, stages, clues, assessments, and media without redeploying.

### Affected objects

- Tables: `lesson_content_versions`, `lesson_media`
- Column: `lesson_sessions.content_version_id`
- Helper: `is_teacher_user()`
- Storage bucket: `lesson-media` + RLS policies

### Data impact

- Additive only
- Existing sessions unchanged until explicitly linked to a published version
- Students cannot read drafts; published content readable when session is linked

### Manual steps

1. Apply `APPLY_007_ONLY.sql` first (team isolation)
2. Apply `APPLY_008_ONLY.sql`
3. Open `/#/teacher/content-studio` and create a demo draft
