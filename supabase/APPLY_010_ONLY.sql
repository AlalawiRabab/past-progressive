-- APPLY_010_ONLY.sql
-- Team discussion messages + allow document slides in lesson_media.
-- Safe to re-run. Do NOT re-run 007/008/009.

-- 1) Extend lesson_media kinds for PDF / slide documents
alter table public.lesson_media drop constraint if exists lesson_media_kind_check;
alter table public.lesson_media
  add constraint lesson_media_kind_check
  check (kind in ('image', 'video', 'audio', 'document'));

-- 2) Team discussion (in-app chat; teacher can monitor own session teams only)
create table if not exists public.team_discussion_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.lesson_sessions(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  team_key text not null,
  participant_id uuid references public.session_participants(id) on delete set null,
  sender_role text not null check (sender_role in ('student', 'teacher')),
  display_name text not null,
  message text not null check (char_length(trim(message)) > 0 and char_length(message) <= 2000),
  is_deleted boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists team_discussion_session_team_idx
  on public.team_discussion_messages (session_id, team_key, created_at);

alter table public.team_discussion_messages enable row level security;

drop policy if exists team_discussion_select on public.team_discussion_messages;
create policy team_discussion_select on public.team_discussion_messages
  for select to authenticated
  using (
    public.is_session_teacher(session_id)
    or (
      public.is_session_participant(session_id)
      and team_id in (
        select sp.team_id
        from public.session_participants sp
        where sp.user_id = auth.uid()
          and sp.session_id = team_discussion_messages.session_id
      )
    )
  );

drop policy if exists team_discussion_insert on public.team_discussion_messages;
create policy team_discussion_insert on public.team_discussion_messages
  for insert to authenticated
  with check (
    (
      public.is_session_teacher(session_id)
      and sender_role = 'teacher'
    )
    or (
      sender_role = 'student'
      and participant_id in (
        select sp.id
        from public.session_participants sp
        where sp.user_id = auth.uid()
          and sp.session_id = team_discussion_messages.session_id
          and sp.team_id = team_discussion_messages.team_id
      )
    )
  );

drop policy if exists team_discussion_teacher_moderate on public.team_discussion_messages;
create policy team_discussion_teacher_moderate on public.team_discussion_messages
  for update to authenticated
  using (public.is_session_teacher(session_id))
  with check (public.is_session_teacher(session_id));

do $pub$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'team_discussion_messages'
  ) then
    execute 'alter publication supabase_realtime add table public.team_discussion_messages';
  end if;
end
$pub$;

do $verify$
begin
  if to_regclass('public.team_discussion_messages') is null then
    raise exception 'APPLY_010 failed: team_discussion_messages missing';
  end if;
  raise notice 'APPLY_010 OK: team discussion + document media kind';
end
$verify$;
