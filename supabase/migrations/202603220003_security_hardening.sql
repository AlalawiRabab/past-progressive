-- Security hardening: team-scoped writes, join-by-code RPC, protected answer keys.
-- Run AFTER 202603220001_init.sql and 202603220002_rls.sql

-- Fix profile default role: never default anonymous users to teacher
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, role, display_name, email)
  values (
    new.id,
    coalesce((new.raw_user_meta_data->>'role')::public.app_role, 'student'),
    coalesce(new.raw_user_meta_data->>'display_name', new.email, 'Participant'),
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Helpers
create or replace function public.participant_team_id(p_session_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select sp.team_id
  from public.session_participants sp
  where sp.session_id = p_session_id
    and sp.user_id = auth.uid()
  order by sp.joined_at desc
  limit 1;
$$;

create or replace function public.is_team_member(p_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.session_participants sp
    where sp.team_id = p_team_id
      and sp.user_id = auth.uid()
  );
$$;

-- Safe join lookup: returns limited session fields by code (no settings dump of all open sessions)
create or replace function public.get_session_by_join_code(p_code text)
returns table (
  id uuid,
  join_code text,
  title text,
  status public.session_status,
  pace_mode public.pace_mode,
  current_stage text,
  duration_minutes int
)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  select
    s.id,
    s.join_code,
    s.title,
    s.status,
    s.pace_mode,
    s.current_stage,
    s.duration_minutes
  from public.lesson_sessions s
  where upper(s.join_code) = upper(trim(p_code))
    and s.status in ('waiting', 'active', 'paused')
  limit 1;
end;
$$;

revoke all on function public.get_session_by_join_code(text) from public;
grant execute on function public.get_session_by_join_code(text) to anon, authenticated;

-- Teams for join flow (before participant row exists)
create or replace function public.get_teams_by_join_code(p_code text)
returns table (
  id uuid,
  session_id uuid,
  team_key text,
  name text,
  sort_order int
)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  select t.id, t.session_id, t.team_key, t.name, t.sort_order
  from public.teams t
  join public.lesson_sessions s on s.id = t.session_id
  where upper(s.join_code) = upper(trim(p_code))
    and s.status in ('waiting', 'active', 'paused')
  order by t.sort_order;
end;
$$;

revoke all on function public.get_teams_by_join_code(text) from public;
grant execute on function public.get_teams_by_join_code(text) to anon, authenticated;

-- Observer invite → limited session lookup
create or replace function public.get_session_by_observer_token(p_token text)
returns table (
  id uuid,
  join_code text,
  title text,
  status public.session_status,
  pace_mode public.pace_mode,
  current_stage text,
  duration_minutes int,
  evaluation_open boolean
)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  select
    s.id,
    s.join_code,
    s.title,
    s.status,
    s.pace_mode,
    s.current_stage,
    s.duration_minutes,
    oi.evaluation_open
  from public.observer_invitations oi
  join public.lesson_sessions s on s.id = oi.session_id
  where oi.token = trim(p_token)
    and oi.is_active = true
  limit 1;
end;
$$;

revoke all on function public.get_session_by_observer_token(text) from public;
grant execute on function public.get_session_by_observer_token(text) to anon, authenticated;

-- Tighten open-session listing (was readable to anyone)
drop policy if exists sessions_participant_select on public.lesson_sessions;
create policy sessions_participant_select on public.lesson_sessions
  for select using (
    public.is_session_teacher(id)
    or public.is_session_participant(id)
  );

-- Allow authenticated users to read a session they just looked up only via membership/teacher.
-- Join flow uses get_session_by_join_code() then inserts participant.

-- Protected answer keys (teacher only)
create table if not exists public.protected_answer_keys (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.lesson_sessions(id) on delete cascade,
  template_id uuid references public.lesson_templates(id) on delete cascade,
  question_id text not null,
  answer_key jsonb not null,
  created_at timestamptz not null default now(),
  unique (session_id, question_id)
);

alter table public.protected_answer_keys enable row level security;

drop policy if exists answer_keys_teacher_only on public.protected_answer_keys;
create policy answer_keys_teacher_only on public.protected_answer_keys
  for all using (
    (session_id is not null and public.is_session_teacher(session_id))
    or auth.uid() in (select id from public.profiles where role = 'teacher')
  )
  with check (
    (session_id is not null and public.is_session_teacher(session_id))
    or auth.uid() in (select id from public.profiles where role = 'teacher')
  );

-- Whiteboard: students write only in their team section
drop policy if exists whiteboard_items_insert on public.whiteboard_items;
create policy whiteboard_items_insert on public.whiteboard_items
  for insert with check (
    public.is_session_teacher(session_id)
    or (
      public.is_session_participant(session_id)
      and public.is_team_member(team_id)
      and team_id = public.participant_team_id(session_id)
    )
  );

drop policy if exists whiteboard_items_update on public.whiteboard_items;
create policy whiteboard_items_update on public.whiteboard_items
  for update using (
    public.is_session_teacher(session_id)
    or (
      public.is_session_participant(session_id)
      and public.is_team_member(team_id)
      and team_id = public.participant_team_id(session_id)
    )
  )
  with check (
    public.is_session_teacher(session_id)
    or (
      public.is_session_participant(session_id)
      and public.is_team_member(team_id)
      and team_id = public.participant_team_id(session_id)
    )
  );

drop policy if exists whiteboard_items_delete on public.whiteboard_items;
create policy whiteboard_items_delete on public.whiteboard_items
  for delete using (
    public.is_session_teacher(session_id)
    or (
      public.is_session_participant(session_id)
      and public.is_team_member(team_id)
      and team_id = public.participant_team_id(session_id)
    )
  );

-- Signals / completion: only own team_key (or teacher)
drop policy if exists signals_access on public.team_signals;
create policy signals_select on public.team_signals
  for select using (
    public.is_session_teacher(session_id) or public.is_session_participant(session_id)
  );

create policy signals_insert_own_team on public.team_signals
  for insert with check (
    public.is_session_teacher(session_id)
    or (
      public.is_session_participant(session_id)
      and team_key = (
        select t.team_key
        from public.session_participants sp
        join public.teams t on t.id = sp.team_id
        where sp.user_id = auth.uid()
          and sp.session_id = team_signals.session_id
        order by sp.joined_at desc
        limit 1
      )
    )
  );

create policy signals_teacher_update on public.team_signals
  for update using (public.is_session_teacher(session_id))
  with check (public.is_session_teacher(session_id));

drop policy if exists completion_access on public.mission_completion_events;
create policy completion_select on public.mission_completion_events
  for select using (
    public.is_session_teacher(session_id) or public.is_session_participant(session_id)
  );

create policy completion_insert_own_team on public.mission_completion_events
  for insert with check (
    public.is_session_teacher(session_id)
    or (
      public.is_session_participant(session_id)
      and team_key = (
        select t.team_key
        from public.session_participants sp
        join public.teams t on t.id = sp.team_id
        where sp.user_id = auth.uid()
          and sp.session_id = mission_completion_events.session_id
        order by sp.joined_at desc
        limit 1
      )
    )
  );

-- Observer evaluation only while invitation evaluation_open = true
drop policy if exists observer_eval_insert on public.observer_evaluations;
create policy observer_eval_insert on public.observer_evaluations
  for insert with check (
    public.is_session_participant(session_id)
    and exists (
      select 1
      from public.session_participants sp
      where sp.id = observer_participant_id
        and sp.user_id = auth.uid()
        and sp.role = 'observer'
        and sp.session_id = observer_evaluations.session_id
    )
    and exists (
      select 1
      from public.observer_invitations oi
      where oi.session_id = observer_evaluations.session_id
        and oi.is_active = true
        and oi.evaluation_open = true
    )
  );

-- Profiles: ensure teacher role cannot be self-escalated by students
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = (select p.role from public.profiles p where p.id = auth.uid())
  );

-- Realtime publication helpers (safe to re-run)
do $$
begin
  begin
    alter publication supabase_realtime add table public.lesson_sessions;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.teams;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.session_participants;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.whiteboard_items;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.team_signals;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.mission_completion_events;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.notifications;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.teacher_evaluations;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.observer_evaluations;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.presentation_states;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.student_answers;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.score_transactions;
  exception when duplicate_object then null;
  end;
end $$;
