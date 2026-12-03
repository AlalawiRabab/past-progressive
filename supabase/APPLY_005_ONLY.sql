-- Apply ONLY if Realtime is missing for new tables.
-- Source: migrations/202603230002_realtime_ensure.sql
-- Do NOT run RUN_ALL.sql or APPLY_004_ONLY.sql again.

do $$
begin
  begin alter publication supabase_realtime add table public.team_timers; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.team_submissions; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.unlocked_clues; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.assessment_attempts; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.assessment_answers; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.self_assessments; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.team_awards; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.student_badges; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.badges; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.whiteboard_items; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.whiteboards; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.whiteboard_sections; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.presentation_states; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.lesson_sessions; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.teams; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.session_participants; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.team_signals; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.mission_completion_events; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.notifications; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.teacher_evaluations; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.observer_evaluations; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.score_transactions; exception when duplicate_object then null; end;
end $$;

notify pgrst, 'reload schema';
