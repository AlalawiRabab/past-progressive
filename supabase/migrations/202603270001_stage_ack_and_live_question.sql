-- 009: Student stage acknowledgement + live question pointer (compatible with production + v2-test)
-- Does NOT re-run 007/008. Safe additive migration.

alter table public.session_participants
  add column if not exists confirmed_stage text,
  add column if not exists confirmed_stage_revision int not null default 0,
  add column if not exists confirmed_at timestamptz,
  add column if not exists confirmed_activity text;

comment on column public.session_participants.confirmed_stage is
  'Last lesson stage the student device rendered and acknowledged.';
comment on column public.session_participants.confirmed_stage_revision is
  'Stage revision from lesson_sessions.settings.live that the student confirmed.';

-- Students may update only their own acknowledgement fields + presence.
drop policy if exists participants_student_ack_update on public.session_participants;
create policy participants_student_ack_update on public.session_participants
  for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Ensure assessment answer stream is published for teacher live panel.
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
