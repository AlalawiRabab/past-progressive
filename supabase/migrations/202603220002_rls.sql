-- Row Level Security policies for English Detective Agency

alter table public.profiles enable row level security;
alter table public.lesson_templates enable row level security;
alter table public.lesson_sessions enable row level security;
alter table public.teams enable row level security;
alter table public.session_participants enable row level security;
alter table public.observer_invitations enable row level security;
alter table public.whiteboards enable row level security;
alter table public.whiteboard_sections enable row level security;
alter table public.whiteboard_items enable row level security;
alter table public.team_signals enable row level security;
alter table public.mission_completion_events enable row level security;
alter table public.teacher_evaluations enable row level security;
alter table public.observer_evaluations enable row level security;
alter table public.student_answers enable row level security;
alter table public.score_transactions enable row level security;
alter table public.notifications enable row level security;
alter table public.presentation_states enable row level security;
alter table public.activity_logs enable row level security;

create or replace function public.is_session_teacher(p_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.lesson_sessions s
    where s.id = p_session_id
      and s.teacher_id = auth.uid()
  );
$$;

create or replace function public.is_session_participant(p_session_id uuid)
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
  );
$$;

-- Profiles
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select using (id = auth.uid());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update using (id = auth.uid());

-- Templates readable by authenticated users
drop policy if exists templates_read on public.lesson_templates;
create policy templates_read on public.lesson_templates
  for select to authenticated using (true);

-- Sessions
drop policy if exists sessions_teacher_all on public.lesson_sessions;
create policy sessions_teacher_all on public.lesson_sessions
  for all using (teacher_id = auth.uid())
  with check (teacher_id = auth.uid());

drop policy if exists sessions_participant_select on public.lesson_sessions;
create policy sessions_participant_select on public.lesson_sessions
  for select using (
    public.is_session_participant(id)
    or status in ('waiting', 'active', 'paused')
  );

-- Teams
drop policy if exists teams_select on public.teams;
create policy teams_select on public.teams
  for select using (
    public.is_session_teacher(session_id) or public.is_session_participant(session_id)
  );

drop policy if exists teams_teacher_write on public.teams;
create policy teams_teacher_write on public.teams
  for all using (public.is_session_teacher(session_id))
  with check (public.is_session_teacher(session_id));

-- Participants
drop policy if exists participants_select on public.session_participants;
create policy participants_select on public.session_participants
  for select using (
    public.is_session_teacher(session_id) or public.is_session_participant(session_id) or user_id = auth.uid()
  );

drop policy if exists participants_insert_self on public.session_participants;
create policy participants_insert_self on public.session_participants
  for insert with check (user_id = auth.uid());

drop policy if exists participants_teacher_update on public.session_participants;
create policy participants_teacher_update on public.session_participants
  for update using (public.is_session_teacher(session_id) or user_id = auth.uid());

-- Observer invitations
drop policy if exists observer_invites_teacher on public.observer_invitations;
create policy observer_invites_teacher on public.observer_invitations
  for all using (public.is_session_teacher(session_id))
  with check (public.is_session_teacher(session_id));

drop policy if exists observer_invites_select_active on public.observer_invitations;
create policy observer_invites_select_active on public.observer_invitations
  for select using (is_active = true);

-- Whiteboard
drop policy if exists whiteboards_access on public.whiteboards;
create policy whiteboards_access on public.whiteboards
  for all using (
    public.is_session_teacher(session_id) or public.is_session_participant(session_id)
  )
  with check (public.is_session_teacher(session_id));

drop policy if exists whiteboard_items_select on public.whiteboard_items;
create policy whiteboard_items_select on public.whiteboard_items
  for select using (
    public.is_session_teacher(session_id) or public.is_session_participant(session_id)
  );

drop policy if exists whiteboard_items_insert on public.whiteboard_items;
create policy whiteboard_items_insert on public.whiteboard_items
  for insert with check (
    public.is_session_teacher(session_id) or public.is_session_participant(session_id)
  );

drop policy if exists whiteboard_items_update on public.whiteboard_items;
create policy whiteboard_items_update on public.whiteboard_items
  for update using (
    public.is_session_teacher(session_id) or public.is_session_participant(session_id)
  );

-- Signals / completion
drop policy if exists signals_access on public.team_signals;
create policy signals_access on public.team_signals
  for all using (
    public.is_session_teacher(session_id) or public.is_session_participant(session_id)
  )
  with check (public.is_session_participant(session_id) or public.is_session_teacher(session_id));

drop policy if exists completion_access on public.mission_completion_events;
create policy completion_access on public.mission_completion_events
  for all using (
    public.is_session_teacher(session_id) or public.is_session_participant(session_id)
  )
  with check (public.is_session_participant(session_id) or public.is_session_teacher(session_id));

-- Evaluations
drop policy if exists teacher_eval_teacher on public.teacher_evaluations;
create policy teacher_eval_teacher on public.teacher_evaluations
  for all using (public.is_session_teacher(session_id))
  with check (public.is_session_teacher(session_id));

drop policy if exists teacher_eval_approved_read on public.teacher_evaluations;
create policy teacher_eval_approved_read on public.teacher_evaluations
  for select using (
    status = 'approved' and public.is_session_participant(session_id)
  );

drop policy if exists observer_eval_insert on public.observer_evaluations;
create policy observer_eval_insert on public.observer_evaluations
  for insert with check (public.is_session_participant(session_id));

drop policy if exists observer_eval_select on public.observer_evaluations;
create policy observer_eval_select on public.observer_evaluations
  for select using (
    public.is_session_teacher(session_id)
    or observer_participant_id in (
      select id from public.session_participants where user_id = auth.uid()
    )
  );

-- Student answers
drop policy if exists answers_own on public.student_answers;
create policy answers_own on public.student_answers
  for all using (
    public.is_session_teacher(session_id)
    or participant_id in (
      select id from public.session_participants where user_id = auth.uid()
    )
  )
  with check (
    participant_id in (
      select id from public.session_participants where user_id = auth.uid()
    )
    or public.is_session_teacher(session_id)
  );

-- Scores / notifications / presentation
drop policy if exists scores_teacher on public.score_transactions;
create policy scores_teacher on public.score_transactions
  for all using (public.is_session_teacher(session_id))
  with check (public.is_session_teacher(session_id));

drop policy if exists scores_read on public.score_transactions;
create policy scores_read on public.score_transactions
  for select using (public.is_session_participant(session_id));

drop policy if exists notifications_access on public.notifications;
create policy notifications_access on public.notifications
  for all using (
    public.is_session_teacher(session_id) or public.is_session_participant(session_id)
  )
  with check (public.is_session_teacher(session_id));

drop policy if exists presentation_access on public.presentation_states;
create policy presentation_access on public.presentation_states
  for all using (
    public.is_session_teacher(session_id) or public.is_session_participant(session_id)
  )
  with check (public.is_session_teacher(session_id));

drop policy if exists activity_logs_teacher on public.activity_logs;
create policy activity_logs_teacher on public.activity_logs
  for select using (public.is_session_teacher(session_id));
