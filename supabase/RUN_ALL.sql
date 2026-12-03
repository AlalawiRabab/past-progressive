-- English Detective Agency FULL APPLY
-- Order: init → rls → security_hardening → seed



-- ===== BEGIN 202603220001_init.sql =====

-- English Detective Agency â€” initial schema
-- Run in Supabase SQL editor in filename order.
-- Light educational platform for Past Progressive lesson sessions.

create extension if not exists "pgcrypto";

do $$ begin
  create type public.app_role as enum ('teacher', 'student', 'observer');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.session_status as enum ('draft', 'waiting', 'active', 'paused', 'completed', 'archived');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.pace_mode as enum ('teacher_paced', 'student_paced');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.mission_status as enum (
    'not_started', 'in_progress', 'submitted', 'under_review', 'revision_required', 'approved'
  );
exception when duplicate_object then null;
end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null default 'teacher',
  display_name text,
  email text,
  locale text not null default 'en',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.lesson_templates (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  grammar_topic text not null default 'Past Progressive',
  subject text not null default 'English',
  grade text not null default '5',
  duration_minutes int not null default 45 check (duration_minutes > 0),
  mastery_threshold int not null default 80 check (mastery_threshold between 1 and 100),
  school_name_ar text not null default 'ط§ظ„ط§ط¨طھط¯ط§ط¦ظٹط© ط§ظ„ط³ط§ط¨ط¹ط© ظˆط§ظ„ط¹ط´ط±ظˆظ† ط¨ط¹ط¯ ط§ظ„ظ…ط§ط¦ط©',
  education_department_ar text not null default 'ط¥ط¯ط§ط±ط© طھط¹ظ„ظٹظ… ظ…ظ†ط·ظ‚ط© ط§ظ„ظ…ط¯ظٹظ†ط© ط§ظ„ظ…ظ†ظˆط±ط©',
  teacher_name_en text not null default 'Rabab Alalawi',
  teacher_name_ar text not null default 'ط±ط¨ط§ط¨ ط§ظ„ط¹ظ„ظˆظٹ',
  principal_name_ar text not null default 'ظ„ظٹظ„ظ‰ ط§ظ„ط­ط±ط¨ظٹ',
  opening_message text not null,
  learning_objectives jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.lesson_sessions (
  id uuid primary key default gen_random_uuid(),
  template_id uuid references public.lesson_templates(id) on delete set null,
  teacher_id uuid not null references auth.users(id) on delete cascade,
  join_code text not null,
  title text not null,
  status public.session_status not null default 'draft',
  pace_mode public.pace_mode not null default 'teacher_paced',
  current_stage text not null default 'secret_mission',
  scheduled_at timestamptz,
  started_at timestamptz,
  ended_at timestamptz,
  duration_minutes int not null default 45,
  student_capacity int,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (join_code)
);

create index if not exists lesson_sessions_teacher_idx on public.lesson_sessions(teacher_id);
create index if not exists lesson_sessions_status_idx on public.lesson_sessions(status);

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.lesson_sessions(id) on delete cascade,
  team_key text not null,
  name text not null,
  sort_order int not null default 1,
  mission_status public.mission_status not null default 'not_started',
  score int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, team_key)
);

create table if not exists public.session_participants (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.lesson_sessions(id) on delete cascade,
  team_id uuid references public.teams(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  display_name text not null,
  role public.app_role not null,
  student_role text,
  is_online boolean not null default true,
  joined_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create index if not exists session_participants_session_idx on public.session_participants(session_id);

create table if not exists public.observer_invitations (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.lesson_sessions(id) on delete cascade,
  token text not null unique,
  label text,
  is_active boolean not null default true,
  evaluation_open boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz
);

create table if not exists public.whiteboards (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null unique references public.lesson_sessions(id) on delete cascade,
  title text not null default 'Detective Investigation Board',
  created_at timestamptz not null default now()
);

create table if not exists public.whiteboard_sections (
  id uuid primary key default gen_random_uuid(),
  whiteboard_id uuid not null references public.whiteboards(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  is_locked boolean not null default false,
  unique (whiteboard_id, team_id)
);

create table if not exists public.whiteboard_items (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.lesson_sessions(id) on delete cascade,
  whiteboard_id uuid not null references public.whiteboards(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  author_id uuid references public.session_participants(id) on delete set null,
  item_type text not null check (item_type in ('text', 'sticky', 'word_card', 'drawing', 'highlighter')),
  content jsonb not null default '{}'::jsonb,
  position_x numeric not null default 0,
  position_y numeric not null default 0,
  width numeric,
  height numeric,
  color text,
  version int not null default 1,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.team_signals (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.lesson_sessions(id) on delete cascade,
  team_key text not null,
  signal_type text not null,
  teacher_response text,
  created_at timestamptz not null default now(),
  responded_at timestamptz
);

create table if not exists public.mission_completion_events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.lesson_sessions(id) on delete cascade,
  team_key text not null,
  idempotency_key text not null unique,
  attempt_number int not null default 1,
  completed_at timestamptz not null default now(),
  elapsed_seconds int,
  finish_rank int,
  created_at timestamptz not null default now()
);

create table if not exists public.teacher_evaluations (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.lesson_sessions(id) on delete cascade,
  team_key text not null,
  scores jsonb not null default '{}'::jsonb,
  private_notes text,
  public_feedback text,
  total_score numeric,
  status text not null default 'draft' check (status in ('draft', 'approved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, team_key)
);

create table if not exists public.observer_evaluations (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.lesson_sessions(id) on delete cascade,
  team_key text not null,
  observer_participant_id uuid not null references public.session_participants(id) on delete cascade,
  scores jsonb not null default '{}'::jsonb,
  notes text,
  average_score numeric,
  created_at timestamptz not null default now(),
  unique (session_id, team_key, observer_participant_id)
);

create table if not exists public.student_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.lesson_sessions(id) on delete cascade,
  participant_id uuid not null references public.session_participants(id) on delete cascade,
  stage_id text not null,
  question_id text not null,
  answer jsonb not null,
  is_correct boolean,
  score numeric,
  created_at timestamptz not null default now(),
  unique (session_id, participant_id, stage_id, question_id)
);

create table if not exists public.score_transactions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.lesson_sessions(id) on delete cascade,
  team_key text not null,
  delta int not null,
  reason text not null,
  created_by uuid references auth.users(id) on delete set null,
  idempotency_key text unique,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.lesson_sessions(id) on delete cascade,
  event_type text not null,
  team_key text,
  payload jsonb not null default '{}'::jsonb,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.presentation_states (
  session_id uuid primary key references public.lesson_sessions(id) on delete cascade,
  mode text not null default 'lesson',
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.lesson_sessions(id) on delete cascade,
  actor_id uuid,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- updated_at helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists lesson_sessions_updated_at on public.lesson_sessions;
create trigger lesson_sessions_updated_at before update on public.lesson_sessions
for each row execute function public.set_updated_at();

drop trigger if exists teams_updated_at on public.teams;
create trigger teams_updated_at before update on public.teams
for each row execute function public.set_updated_at();

-- Auto profile for new auth users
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

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ===== END 202603220001_init.sql =====


-- ===== BEGIN 202603220002_rls.sql =====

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


-- ===== END 202603220002_rls.sql =====


-- ===== BEGIN 202603220003_security_hardening.sql =====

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

-- Observer invite â†’ limited session lookup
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


-- ===== END 202603220003_security_hardening.sql =====


-- ===== BEGIN seed.sql =====

-- Development seed for lesson template content only.
-- Do NOT insert fake student identities into production.

insert into public.lesson_templates (
  slug,
  title,
  grammar_topic,
  subject,
  grade,
  duration_minutes,
  mastery_threshold,
  school_name_ar,
  education_department_ar,
  teacher_name_en,
  teacher_name_ar,
  principal_name_ar,
  opening_message,
  learning_objectives
)
values (
  'mystery-of-yesterday',
  'The Mystery of Yesterday',
  'Past Progressive',
  'English',
  '5',
  45,
  80,
  'ط§ظ„ط§ط¨طھط¯ط§ط¦ظٹط© ط§ظ„ط³ط§ط¨ط¹ط© ظˆط§ظ„ط¹ط´ط±ظˆظ† ط¨ط¹ط¯ ط§ظ„ظ…ط§ط¦ط©',
  'ط¥ط¯ط§ط±ط© طھط¹ظ„ظٹظ… ظ…ظ†ط·ظ‚ط© ط§ظ„ظ…ط¯ظٹظ†ط© ط§ظ„ظ…ظ†ظˆط±ط©',
  'Rabab Alalawi',
  'ط±ط¨ط§ط¨ ط§ظ„ط¹ظ„ظˆظٹ',
  'ظ„ظٹظ„ظ‰ ط§ظ„ط­ط±ط¨ظٹ',
  $msg$Attention, detectives!
Yesterday, at 8 o'clock, the school trophy disappeared!
We need your help.
What was everyone doing?
Your mission is to investigate, collect clues and solve the mystery.
Are you ready?$msg$,
  jsonb_build_array(
    'I can use was and were.',
    'I can use verbs with -ing.',
    'I can make affirmative sentences.',
    'I can make negative sentences.',
    'I can ask questions.',
    'I can use short answers.',
    'I can talk about yesterday.'
  )
)
on conflict (slug) do update set
  title = excluded.title,
  opening_message = excluded.opening_message,
  learning_objectives = excluded.learning_objectives,
  updated_at = now();


-- ===== END seed.sql =====

