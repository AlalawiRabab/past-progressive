-- Incremental migration only (do NOT re-run RUN_ALL.sql)
-- Adds synced timers, assessments, awards, and team submissions.

create table if not exists public.team_timers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.lesson_sessions(id) on delete cascade,
  -- use '__session__' for lesson-wide timer (avoids NULL unique issues)
  team_key text not null default '__session__',
  scope text not null default 'team' check (scope in ('session', 'team')),
  duration_seconds int not null default 600 check (duration_seconds > 0),
  remaining_seconds int,
  status text not null default 'idle' check (status in ('idle', 'running', 'paused', 'finished')),
  started_at timestamptz,
  ends_at timestamptz,
  server_offset_ms int not null default 0,
  updated_at timestamptz not null default now(),
  unique (session_id, team_key, scope)
);

create table if not exists public.team_submissions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.lesson_sessions(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  team_key text not null,
  stage_id text not null default 'mission_rooms',
  activity_key text not null default 'main',
  content jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'submitted', 'approved', 'revision_required')),
  is_shared_public boolean not null default false,
  created_by uuid references public.session_participants(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists team_submissions_session_idx on public.team_submissions(session_id);

create table if not exists public.assessment_attempts (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.lesson_sessions(id) on delete cascade,
  participant_id uuid not null references public.session_participants(id) on delete cascade,
  assessment_type text not null check (assessment_type in ('pre', 'post')),
  score numeric,
  max_score numeric,
  percent numeric,
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted', 'scored')),
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  unique (session_id, participant_id, assessment_type)
);

create table if not exists public.assessment_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.assessment_attempts(id) on delete cascade,
  question_id text not null,
  skill text,
  answer jsonb not null,
  is_correct boolean,
  score numeric,
  needs_teacher_review boolean not null default false,
  created_at timestamptz not null default now(),
  unique (attempt_id, question_id)
);

create table if not exists public.self_assessments (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.lesson_sessions(id) on delete cascade,
  participant_id uuid not null references public.session_participants(id) on delete cascade,
  skill_key text not null,
  level int not null check (level between 1 and 4),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, participant_id, skill_key)
);

create table if not exists public.badges (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  kind text not null check (kind in ('individual', 'team')),
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.student_badges (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.lesson_sessions(id) on delete cascade,
  participant_id uuid not null references public.session_participants(id) on delete cascade,
  badge_id uuid not null references public.badges(id) on delete cascade,
  awarded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (session_id, participant_id, badge_id)
);

create table if not exists public.team_awards (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.lesson_sessions(id) on delete cascade,
  team_key text not null,
  badge_id uuid not null references public.badges(id) on delete cascade,
  awarded_by uuid references auth.users(id) on delete set null,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  unique (session_id, team_key, badge_id)
);

create table if not exists public.unlocked_clues (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.lesson_sessions(id) on delete cascade,
  team_key text not null,
  clue_key text not null,
  unlocked_at timestamptz not null default now(),
  unlocked_by uuid references auth.users(id) on delete set null,
  unique (session_id, clue_key)
);

-- RLS
alter table public.team_timers enable row level security;
alter table public.team_submissions enable row level security;
alter table public.assessment_attempts enable row level security;
alter table public.assessment_answers enable row level security;
alter table public.self_assessments enable row level security;
alter table public.badges enable row level security;
alter table public.student_badges enable row level security;
alter table public.team_awards enable row level security;
alter table public.unlocked_clues enable row level security;

drop policy if exists timers_select on public.team_timers;
create policy timers_select on public.team_timers
  for select using (public.is_session_teacher(session_id) or public.is_session_participant(session_id));

drop policy if exists timers_teacher_write on public.team_timers;
create policy timers_teacher_write on public.team_timers
  for all using (public.is_session_teacher(session_id))
  with check (public.is_session_teacher(session_id));

drop policy if exists submissions_select on public.team_submissions;
create policy submissions_select on public.team_submissions
  for select using (
    public.is_session_teacher(session_id)
    or public.is_session_participant(session_id)
  );

drop policy if exists submissions_insert on public.team_submissions;
create policy submissions_insert on public.team_submissions
  for insert with check (
    public.is_session_teacher(session_id)
    or (
      public.is_session_participant(session_id)
      and team_key = (
        select t.team_key from public.session_participants sp
        join public.teams t on t.id = sp.team_id
        where sp.user_id = auth.uid() and sp.session_id = team_submissions.session_id
        order by sp.joined_at desc limit 1
      )
    )
  );

drop policy if exists submissions_update on public.team_submissions;
create policy submissions_update on public.team_submissions
  for update using (
    public.is_session_teacher(session_id)
    or (
      public.is_session_participant(session_id)
      and team_key = (
        select t.team_key from public.session_participants sp
        join public.teams t on t.id = sp.team_id
        where sp.user_id = auth.uid() and sp.session_id = team_submissions.session_id
        order by sp.joined_at desc limit 1
      )
    )
  );

drop policy if exists attempts_access on public.assessment_attempts;
create policy attempts_access on public.assessment_attempts
  for all using (
    public.is_session_teacher(session_id)
    or participant_id in (select id from public.session_participants where user_id = auth.uid())
  )
  with check (
    public.is_session_teacher(session_id)
    or participant_id in (select id from public.session_participants where user_id = auth.uid())
  );

drop policy if exists assessment_answers_access on public.assessment_answers;
create policy assessment_answers_access on public.assessment_answers
  for all using (
    attempt_id in (
      select a.id from public.assessment_attempts a
      where public.is_session_teacher(a.session_id)
         or a.participant_id in (select id from public.session_participants where user_id = auth.uid())
    )
  )
  with check (
    attempt_id in (
      select a.id from public.assessment_attempts a
      where public.is_session_teacher(a.session_id)
         or a.participant_id in (select id from public.session_participants where user_id = auth.uid())
    )
  );

drop policy if exists self_assess_access on public.self_assessments;
create policy self_assess_access on public.self_assessments
  for all using (
    public.is_session_teacher(session_id)
    or participant_id in (select id from public.session_participants where user_id = auth.uid())
  )
  with check (
    public.is_session_teacher(session_id)
    or participant_id in (select id from public.session_participants where user_id = auth.uid())
  );

drop policy if exists badges_read on public.badges;
create policy badges_read on public.badges for select to authenticated using (true);

drop policy if exists badges_teacher_write on public.badges;
create policy badges_teacher_write on public.badges
  for all using (auth.uid() in (select id from public.profiles where role = 'teacher'))
  with check (auth.uid() in (select id from public.profiles where role = 'teacher'));

drop policy if exists student_badges_select on public.student_badges;
create policy student_badges_select on public.student_badges
  for select using (public.is_session_teacher(session_id) or public.is_session_participant(session_id));

drop policy if exists student_badges_teacher on public.student_badges;
create policy student_badges_teacher on public.student_badges
  for all using (public.is_session_teacher(session_id))
  with check (public.is_session_teacher(session_id));

drop policy if exists team_awards_select on public.team_awards;
create policy team_awards_select on public.team_awards
  for select using (
    public.is_session_teacher(session_id)
    or (is_published = true and public.is_session_participant(session_id))
  );

drop policy if exists team_awards_teacher on public.team_awards;
create policy team_awards_teacher on public.team_awards
  for all using (public.is_session_teacher(session_id))
  with check (public.is_session_teacher(session_id));

drop policy if exists clues_select on public.unlocked_clues;
create policy clues_select on public.unlocked_clues
  for select using (public.is_session_teacher(session_id) or public.is_session_participant(session_id));

drop policy if exists clues_teacher on public.unlocked_clues;
create policy clues_teacher on public.unlocked_clues
  for all using (public.is_session_teacher(session_id))
  with check (public.is_session_teacher(session_id));

-- Seed default badges (idempotent)
insert into public.badges (slug, title, kind, description) values
  ('grammar-detective', 'Grammar Detective', 'individual', 'Strong Past Progressive accuracy'),
  ('super-speaker', 'Super Speaker', 'individual', 'Confident English communication'),
  ('brilliant-investigator', 'Brilliant Investigator', 'individual', 'Careful clue analysis'),
  ('code-master', 'Code Master', 'individual', 'Excellent short answers'),
  ('mystery-solver', 'Mystery Solver', 'individual', 'Helped crack the case'),
  ('grammar-champions', 'Grammar Champions', 'team', 'Best grammar accuracy'),
  ('best-teamwork', 'Best Teamwork', 'team', 'Outstanding collaboration'),
  ('most-creative', 'Most Creative Team', 'team', 'Creative mission output'),
  ('best-presentation', 'Best Presentation', 'team', 'Clear presentation'),
  ('best-english', 'Best English Communication', 'team', 'Strong team English use'),
  ('accuracy-champions', 'Accuracy Champions', 'team', 'High accuracy'),
  ('mission-masters', 'Mission Masters', 'team', 'Excellent mission completion'),
  ('first-mission', 'First Mission Completed', 'team', 'First team to complete'),
  ('audience-choice', 'Audience Choice Award', 'team', 'Chosen by observers')
on conflict (slug) do nothing;

-- Realtime publication (safe re-run)
do $$
begin
  begin alter publication supabase_realtime add table public.team_timers; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.team_submissions; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.unlocked_clues; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.assessment_attempts; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.self_assessments; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.team_awards; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.whiteboards; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.whiteboard_sections; exception when duplicate_object then null; end;
end $$;

-- Force PostgREST to refresh schema cache after DDL
notify pgrst, 'reload schema';
