-- Migration 008: Lesson Content Studio (draft/preview/publish) + media library.
-- Safe: additive only. Does not modify student writings or active session rows.

create table if not exists public.lesson_content_versions (
  id uuid primary key default gen_random_uuid(),
  template_id uuid references public.lesson_templates(id) on delete set null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  version_label text not null default 'Draft',
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  title text not null default 'The Mystery of Yesterday',
  subtitle text not null default 'English Detective Agency',
  grade text not null default '5',
  teacher_name text,
  duration_minutes int not null default 45,
  description text not null default '',
  objectives jsonb not null default '[]'::jsonb,
  story jsonb not null default '{}'::jsonb,
  stages jsonb not null default '[]'::jsonb,
  missions jsonb not null default '{}'::jsonb,
  clues jsonb not null default '{}'::jsonb,
  assessments jsonb not null default '{}'::jsonb,
  cover_media_id uuid,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists lesson_content_versions_owner_idx
  on public.lesson_content_versions(owner_id, updated_at desc);

create table if not exists public.lesson_media (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('image', 'video', 'audio')),
  title text not null default 'Untitled',
  alt_text text,
  storage_path text,
  external_url text,
  mime_type text,
  size_bytes bigint,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists lesson_media_owner_idx on public.lesson_media(owner_id, created_at desc);

alter table public.lesson_sessions
  add column if not exists content_version_id uuid references public.lesson_content_versions(id) on delete set null;

alter table public.lesson_content_versions enable row level security;
alter table public.lesson_media enable row level security;

create or replace function public.is_teacher_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'teacher'
  );
$$;

revoke all on function public.is_teacher_user() from public;
grant execute on function public.is_teacher_user() to authenticated;

drop policy if exists content_versions_teacher_all on public.lesson_content_versions;
create policy content_versions_teacher_all on public.lesson_content_versions
  for all using (owner_id = auth.uid() and public.is_teacher_user())
  with check (owner_id = auth.uid() and public.is_teacher_user());

drop policy if exists content_versions_published_read on public.lesson_content_versions;
create policy content_versions_published_read on public.lesson_content_versions
  for select using (
    status = 'published'
    and (
      public.is_teacher_user()
      or exists (
        select 1 from public.lesson_sessions s
        where s.content_version_id = lesson_content_versions.id
          and public.is_session_participant(s.id)
      )
    )
  );

drop policy if exists lesson_media_teacher_all on public.lesson_media;
create policy lesson_media_teacher_all on public.lesson_media
  for all using (owner_id = auth.uid() and public.is_teacher_user())
  with check (owner_id = auth.uid() and public.is_teacher_user());

-- Storage bucket for educational media (private; teachers via signed/authenticated policies).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'lesson-media',
  'lesson-media',
  false,
  52428800,
  array[
    'image/png',
    'image/jpeg',
    'image/webp',
    'video/mp4',
    'video/webm',
    'audio/mpeg',
    'audio/wav'
  ]
)
on conflict (id) do nothing;

drop policy if exists lesson_media_storage_select on storage.objects;
create policy lesson_media_storage_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'lesson-media'
    and (
      public.is_teacher_user()
      or (storage.foldername(name))[1] = 'published'
    )
  );

drop policy if exists lesson_media_storage_teacher_write on storage.objects;
create policy lesson_media_storage_teacher_write on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'lesson-media'
    and public.is_teacher_user()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists lesson_media_storage_teacher_update on storage.objects;
create policy lesson_media_storage_teacher_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'lesson-media'
    and public.is_teacher_user()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists lesson_media_storage_teacher_delete on storage.objects;
create policy lesson_media_storage_teacher_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'lesson-media'
    and public.is_teacher_user()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

notify pgrst, 'reload schema';
