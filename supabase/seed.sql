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
  'الابتدائية السابعة والعشرون بعد المائة',
  'إدارة تعليم منطقة المدينة المنورة',
  'Rabab Alalawi',
  'رباب العلوي',
  'ليلى الحربي',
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
