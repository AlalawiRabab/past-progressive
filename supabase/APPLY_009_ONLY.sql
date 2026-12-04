-- APPLY_009_ONLY.sql
-- Student stage acknowledgements + ensure assessment realtime publication.
-- Run in Supabase SQL Editor when ready. Do NOT re-run 007/008.
-- Compatible with shared production + past-progressive-v2-test Supabase project.

alter table public.session_participants
  add column if not exists confirmed_stage text,
  add column if not exists confirmed_stage_revision int not null default 0,
  add column if not exists confirmed_at timestamptz,
  add column if not exists confirmed_activity text;

drop policy if exists participants_student_ack_update on public.session_participants;
create policy participants_student_ack_update on public.session_participants
  for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

do $$
begin
  begin
    alter publication supabase_realtime add table public.assessment_answers;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.assessment_attempts;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.session_participants;
  exception when duplicate_object then null;
  end;
end $$;

-- Verify
select column_name
from information_schema.columns
where table_schema = 'public'
  and table_name = 'session_participants'
  and column_name like 'confirmed%';
order by column_name;
