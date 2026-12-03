-- English Detective Agency — initial schema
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
  school_name_ar text not null default 'الابتدائية السابعة والعشرون بعد المائة',
  education_department_ar text not null default 'إدارة تعليم منطقة المدينة المنورة',
  teacher_name_en text not null default 'Rabab Alalawi',
  teacher_name_ar text not null default 'رباب العلوي',
  principal_name_ar text not null default 'ليلى الحربي',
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
