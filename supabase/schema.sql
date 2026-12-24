-- =====================================================================
--  Zhaditek Library: database schema
--  Run this whole file once in Supabase: SQL Editor -> New query -> Run.
--  It is safe to run again (it only creates what is missing).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Profiles: one row per friend (name, picture, colour).
--    Accounts themselves live in Supabase Auth; a profile row is
--    created automatically when you add a user in the dashboard.
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'New friend',
  avatar_path  text,                       -- path inside the "media" bucket
  color        text not null default '#b5653d',
  bio          text,
  created_at   timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, split_part(coalesce(new.email, 'friend'), '@', 1))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Profiles for users that already existed before this script ran.
insert into public.profiles (id, display_name)
select id, split_part(coalesce(email, 'friend'), '@', 1) from auth.users
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 2. Memes: the heart of the library.
-- ---------------------------------------------------------------------
create table if not exists public.memes (
  id             uuid primary key default gen_random_uuid(),
  no             bigint generated always as identity unique, -- catalogue number, used in links: #/m/12
  title          text not null check (char_length(title) between 1 and 200),
  quote          text,                     -- the phrase itself
  said_by        uuid[] not null default '{}',  -- which friends said it
  said_by_other  text,                     -- someone outside the group ("the taxi driver")
  story          text,                     -- how it happened / context
  people         uuid[] not null default '{}',  -- friends involved in the moment
  tags           text[] not null default '{}',
  occurred_on    date,                     -- when it happened (can be rough)
  date_precision text not null default 'day'
                 check (date_precision in ('day', 'month', 'year', 'unknown')),
  place          text,
  links          text[] not null default '{}',  -- YouTube / Drive / Instagram links for big videos
  quiz_enabled   boolean not null default true, -- may appear in the future guess-the-meme quiz
  quiz_snippet   text,                     -- optional custom part shown in the quiz
  created_by     uuid not null default auth.uid() references public.profiles (id),
  created_at     timestamptz not null default now(),
  updated_by     uuid references public.profiles (id),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz              -- soft delete: hidden, but kept in history
);

create index if not exists memes_occurred_on_idx on public.memes (occurred_on desc);
create index if not exists memes_tags_idx on public.memes using gin (tags);
create index if not exists memes_people_idx on public.memes using gin (people);

-- ---------------------------------------------------------------------
-- 3. Media attached to a meme: pictures, voice clips / mp3, videos.
-- ---------------------------------------------------------------------
create table if not exists public.meme_media (
  id          uuid primary key default gen_random_uuid(),
  meme_id     uuid not null references public.memes (id) on delete cascade,
  kind        text not null check (kind in ('image', 'audio', 'video')),
  path        text not null,              -- path inside the "media" bucket
  caption     text,
  mime        text,
  size_bytes  bigint,
  width       int,
  height      int,
  position    int not null default 0,
  created_by  uuid not null default auth.uid() references public.profiles (id),
  created_at  timestamptz not null default now()
);

create index if not exists meme_media_meme_idx on public.meme_media (meme_id, position);

-- ---------------------------------------------------------------------
-- 4. Edit history: every change to a meme stores the previous version.
-- ---------------------------------------------------------------------
create table if not exists public.meme_revisions (
  id         bigint generated always as identity primary key,
  meme_id    uuid not null references public.memes (id) on delete cascade,
  edited_by  uuid references public.profiles (id),
  edited_at  timestamptz not null default now(),
  snapshot   jsonb not null              -- the meme as it was BEFORE this edit
);

create index if not exists meme_revisions_meme_idx on public.meme_revisions (meme_id, edited_at desc);

create or replace function public.memes_before_update()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  -- these can never be changed by an edit
  new.id := old.id;
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  new.updated_at := now();
  new.updated_by := auth.uid();
  insert into public.meme_revisions (meme_id, edited_by, snapshot)
  values (old.id, auth.uid(), to_jsonb(old));
  return new;
end;
$$;

drop trigger if exists memes_history on public.memes;
create trigger memes_history
  before update on public.memes
  for each row execute function public.memes_before_update();

-- ---------------------------------------------------------------------
-- 5. Security: only logged-in friends can see or change anything.
--    Visitors without an account get nothing back at all.
-- ---------------------------------------------------------------------
alter table public.profiles       enable row level security;
alter table public.memes          enable row level security;
alter table public.meme_media     enable row level security;
alter table public.meme_revisions enable row level security;

revoke all on public.profiles, public.memes, public.meme_media, public.meme_revisions from anon;

-- Newer Supabase projects no longer grant table access automatically,
-- so give signed-in friends exactly what the app needs (rows are still
-- filtered by the policies below).
grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update on public.memes to authenticated;
grant select, insert, update, delete on public.meme_media to authenticated;
grant select on public.meme_revisions to authenticated;
grant usage, select on all sequences in schema public to authenticated;

drop policy if exists "friends read profiles" on public.profiles;
create policy "friends read profiles" on public.profiles
  for select to authenticated using (true);
drop policy if exists "edit own profile" on public.profiles;
create policy "edit own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "friends read memes" on public.memes;
create policy "friends read memes" on public.memes
  for select to authenticated using (true);
drop policy if exists "friends add memes" on public.memes;
create policy "friends add memes" on public.memes
  for insert to authenticated with check (created_by = auth.uid());
drop policy if exists "friends edit memes" on public.memes;
create policy "friends edit memes" on public.memes
  for update to authenticated using (true) with check (true);
-- No delete policy: memes are only ever soft-deleted (deleted_at), so nothing is lost.

drop policy if exists "friends read media" on public.meme_media;
create policy "friends read media" on public.meme_media
  for select to authenticated using (true);
drop policy if exists "friends add media" on public.meme_media;
create policy "friends add media" on public.meme_media
  for insert to authenticated with check (created_by = auth.uid());
drop policy if exists "friends edit media" on public.meme_media;
create policy "friends edit media" on public.meme_media
  for update to authenticated using (true) with check (true);
drop policy if exists "friends remove media" on public.meme_media;
create policy "friends remove media" on public.meme_media
  for delete to authenticated using (true);

drop policy if exists "friends read history" on public.meme_revisions;
create policy "friends read history" on public.meme_revisions
  for select to authenticated using (true);
-- Revisions are written only by the trigger above, never directly.

-- ---------------------------------------------------------------------
-- 6. File storage: a private bucket. Files are only reachable through
--    short-lived signed links handed to logged-in friends.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', false, 52428800)  -- 50 MB, the free-plan maximum
on conflict (id) do update set public = false, file_size_limit = 52428800;

drop policy if exists "friends read files" on storage.objects;
create policy "friends read files" on storage.objects
  for select to authenticated using (bucket_id = 'media');
drop policy if exists "friends upload files" on storage.objects;
create policy "friends upload files" on storage.objects
  for insert to authenticated with check (bucket_id = 'media');
drop policy if exists "uploader removes files" on storage.objects;
create policy "uploader removes files" on storage.objects
  for delete to authenticated using (bucket_id = 'media' and owner_id = auth.uid()::text);

-- ---------------------------------------------------------------------
-- 7. Keep-alive: a tiny function the weekly GitHub Action calls so the
--    free project is never paused. It reveals nothing.
-- ---------------------------------------------------------------------
create or replace function public.ping()
returns text
language sql
stable
as $$ select 'pong'::text $$;

grant execute on function public.ping() to anon, authenticated;
