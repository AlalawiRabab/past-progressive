-- =============================================================================
-- APPLY_009_ONLY.sql  (corrected)
-- Student stage acknowledgements + ensure assessment realtime publication.
-- Safe to re-run. Does NOT touch 007/008. Does NOT drop tables or data.
-- Run this entire file in Supabase SQL Editor.
-- =============================================================================

-- 1) Additive columns (idempotent)
alter table public.session_participants
  add column if not exists confirmed_stage text;

alter table public.session_participants
  add column if not exists confirmed_stage_revision int not null default 0;

alter table public.session_participants
  add column if not exists confirmed_at timestamptz;

alter table public.session_participants
  add column if not exists confirmed_activity text;

comment on column public.session_participants.confirmed_stage is
  'Last lesson stage the student device rendered and acknowledged.';

comment on column public.session_participants.confirmed_stage_revision is
  'Stage revision from lesson_sessions.settings.live that the student confirmed.';

-- 2) RLS: student may update own row (acks / presence).
-- Existing participants_teacher_update already allows user_id = auth.uid();
-- this policy is explicit and safe to re-create.
drop policy if exists participants_student_ack_update on public.session_participants;

create policy participants_student_ack_update
  on public.session_participants
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 3) Realtime publication (skip if already added)
do $pub$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'assessment_answers'
  ) then
    execute 'alter publication supabase_realtime add table public.assessment_answers';
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'assessment_attempts'
  ) then
    execute 'alter publication supabase_realtime add table public.assessment_attempts';
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'session_participants'
  ) then
    execute 'alter publication supabase_realtime add table public.session_participants';
  end if;
end
$pub$;

-- 4) Inline verify (no separate ORDER BY SELECT — avoids SQL Editor multi-statement quirks)
do $verify$
declare
  col_count int;
begin
  select count(*) into col_count
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'session_participants'
    and column_name in (
      'confirmed_stage',
      'confirmed_stage_revision',
      'confirmed_at',
      'confirmed_activity'
    );

  if col_count < 4 then
    raise exception 'APPLY_009 verify failed: expected 4 confirmed_* columns, found %', col_count;
  end if;

  raise notice 'APPLY_009 OK: % confirmed_* columns present on session_participants', col_count;
end
$verify$;
