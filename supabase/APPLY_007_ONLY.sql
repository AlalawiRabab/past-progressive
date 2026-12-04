-- Migration 007: team isolation for whiteboard items + server-side section locks.
-- Safe: no data deletion. Teachers keep full session access.

alter table public.whiteboard_sections
  add column if not exists is_frozen boolean not null default false;

create or replace function public.student_team_id(p_session_id uuid)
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
    and sp.role = 'student'
  order by sp.joined_at desc
  limit 1;
$$;

create or replace function public.is_team_member(p_session_id uuid, p_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.session_participants sp
    where sp.session_id = p_session_id
      and sp.user_id = auth.uid()
      and sp.team_id = p_team_id
  );
$$;

create or replace function public.whiteboard_team_is_locked(p_whiteboard_id uuid, p_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select (ws.is_locked or ws.is_frozen)
      from public.whiteboard_sections ws
      where ws.whiteboard_id = p_whiteboard_id
        and ws.team_id = p_team_id
      limit 1
    ),
    false
  );
$$;

create or replace function public.can_write_whiteboard_team(p_session_id uuid, p_whiteboard_id uuid, p_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.is_session_teacher(p_session_id)
    or (
      public.is_team_member(p_session_id, p_team_id)
      and not public.whiteboard_team_is_locked(p_whiteboard_id, p_team_id)
    );
$$;

revoke all on function public.student_team_id(uuid) from public;
revoke all on function public.is_team_member(uuid, uuid) from public;
revoke all on function public.whiteboard_team_is_locked(uuid, uuid) from public;
revoke all on function public.can_write_whiteboard_team(uuid, uuid, uuid) from public;
grant execute on function public.student_team_id(uuid) to authenticated;
grant execute on function public.is_team_member(uuid, uuid) to authenticated;
grant execute on function public.whiteboard_team_is_locked(uuid, uuid) to authenticated;
grant execute on function public.can_write_whiteboard_team(uuid, uuid, uuid) to authenticated;

drop policy if exists whiteboard_items_select on public.whiteboard_items;
create policy whiteboard_items_select on public.whiteboard_items
  for select using (
    public.is_session_teacher(session_id)
    or public.is_team_member(session_id, team_id)
  );

drop policy if exists whiteboard_items_insert on public.whiteboard_items;
create policy whiteboard_items_insert on public.whiteboard_items
  for insert with check (
    public.can_write_whiteboard_team(session_id, whiteboard_id, team_id)
  );

drop policy if exists whiteboard_items_update on public.whiteboard_items;
create policy whiteboard_items_update on public.whiteboard_items
  for update using (
    public.is_session_teacher(session_id)
    or (
      public.is_team_member(session_id, team_id)
      and not public.whiteboard_team_is_locked(whiteboard_id, team_id)
    )
  )
  with check (
    public.is_session_teacher(session_id)
    or (
      public.is_team_member(session_id, team_id)
      and not public.whiteboard_team_is_locked(whiteboard_id, team_id)
    )
  );

-- Students may only insert/select their own team's signals; teachers full access.
drop policy if exists signals_access on public.team_signals;
drop policy if exists signals_select on public.team_signals;
drop policy if exists signals_insert on public.team_signals;
drop policy if exists signals_update on public.team_signals;

create policy signals_select on public.team_signals
  for select using (
    public.is_session_teacher(session_id)
    or exists (
      select 1
      from public.session_participants sp
      join public.teams t on t.id = sp.team_id
      where sp.session_id = team_signals.session_id
        and sp.user_id = auth.uid()
        and t.team_key = team_signals.team_key
    )
  );

create policy signals_insert on public.team_signals
  for insert with check (
    public.is_session_teacher(session_id)
    or exists (
      select 1
      from public.session_participants sp
      join public.teams t on t.id = sp.team_id
      where sp.session_id = team_signals.session_id
        and sp.user_id = auth.uid()
        and t.team_key = team_signals.team_key
    )
  );

create policy signals_update on public.team_signals
  for update using (public.is_session_teacher(session_id))
  with check (public.is_session_teacher(session_id));

drop policy if exists completion_access on public.mission_completion_events;
drop policy if exists completion_select on public.mission_completion_events;
drop policy if exists completion_insert on public.mission_completion_events;

create policy completion_select on public.mission_completion_events
  for select using (
    public.is_session_teacher(session_id)
    or exists (
      select 1
      from public.session_participants sp
      join public.teams t on t.id = sp.team_id
      where sp.session_id = mission_completion_events.session_id
        and sp.user_id = auth.uid()
        and t.team_key = mission_completion_events.team_key
    )
  );

create policy completion_insert on public.mission_completion_events
  for insert with check (
    public.is_session_teacher(session_id)
    or exists (
      select 1
      from public.session_participants sp
      join public.teams t on t.id = sp.team_id
      where sp.session_id = mission_completion_events.session_id
        and sp.user_id = auth.uid()
        and t.team_key = mission_completion_events.team_key
    )
  );

-- whiteboard_sections previously had RLS enabled with no policies (effective deny).
drop policy if exists whiteboard_sections_select on public.whiteboard_sections;
create policy whiteboard_sections_select on public.whiteboard_sections
  for select using (
    exists (
      select 1 from public.whiteboards w
      where w.id = whiteboard_sections.whiteboard_id
        and (
          public.is_session_teacher(w.session_id)
          or public.is_session_participant(w.session_id)
        )
    )
  );

drop policy if exists whiteboard_sections_teacher_write on public.whiteboard_sections;
create policy whiteboard_sections_teacher_write on public.whiteboard_sections
  for all using (
    exists (
      select 1 from public.whiteboards w
      where w.id = whiteboard_sections.whiteboard_id
        and public.is_session_teacher(w.session_id)
    )
  )
  with check (
    exists (
      select 1 from public.whiteboards w
      where w.id = whiteboard_sections.whiteboard_id
        and public.is_session_teacher(w.session_id)
    )
  );

notify pgrst, 'reload schema';
