-- Apply ONLY this file for whiteboard bootstrap fix.
-- Do NOT re-run RUN_ALL.sql or APPLY_004_ONLY.sql.
-- Source: migrations/202603240001_whiteboard_ensure.sql

create or replace function public.ensure_session_whiteboard(p_session_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  wid uuid;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;

  if not (
    public.is_session_teacher(p_session_id)
    or public.is_session_participant(p_session_id)
  ) then
    raise exception 'not allowed for this session';
  end if;

  select w.id
    into wid
  from public.whiteboards w
  where w.session_id = p_session_id
  order by w.created_at asc
  limit 1;

  if wid is not null then
    return wid;
  end if;

  insert into public.whiteboards (session_id, title)
  values (p_session_id, 'Detective Investigation Board')
  returning id into wid;

  return wid;
end;
$$;

revoke all on function public.ensure_session_whiteboard(uuid) from public;
grant execute on function public.ensure_session_whiteboard(uuid) to authenticated;

-- Split whiteboard policies so a participant can bootstrap the first board row
-- when teacher-side insert was skipped, while teachers retain full control.
drop policy if exists whiteboards_access on public.whiteboards;
drop policy if exists whiteboards_select on public.whiteboards;
drop policy if exists whiteboards_teacher_write on public.whiteboards;
drop policy if exists whiteboards_participant_bootstrap on public.whiteboards;

create policy whiteboards_select on public.whiteboards
  for select using (
    public.is_session_teacher(session_id) or public.is_session_participant(session_id)
  );

create policy whiteboards_teacher_write on public.whiteboards
  for all using (public.is_session_teacher(session_id))
  with check (public.is_session_teacher(session_id));

create policy whiteboards_participant_bootstrap on public.whiteboards
  for insert with check (
    public.is_session_participant(session_id)
    and not exists (
      select 1 from public.whiteboards w where w.session_id = whiteboards.session_id
    )
  );

notify pgrst, 'reload schema';
