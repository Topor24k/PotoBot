-- =====================================================================
-- POTOBOT — initial schema
-- Tables: profiles, templates, booth_sessions, creations, photos
-- Storage: private "creations" bucket, one folder per user: {user_id}/{creation_id}/...
-- Public access to a memory goes ONLY through the get_memory() RPC; storage
-- files are served with short-lived signed URLs generated on the server.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 72 random bits, URL-safe, 12 characters. Used as the permanent QR id.
create or replace function public.generate_slug()
returns text
language sql
volatile
set search_path = ''
as $$
  select translate(encode(extensions.gen_random_bytes(9), 'base64'), '+/', '-_');
$$;

-- ---------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Profiles: read own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Profiles: update own" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Templates (custom, user-saved). Built-in templates ship with the app.
-- ---------------------------------------------------------------------
create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  base_template text not null,
  config jsonb not null,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists templates_owner_idx on public.templates (owner_id, created_at desc);
alter table public.templates enable row level security;

create policy "Templates: read own or public" on public.templates
  for select to authenticated using (is_public or (select auth.uid()) = owner_id);
create policy "Templates: insert own" on public.templates
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Templates: update own" on public.templates
  for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "Templates: delete own" on public.templates
  for delete to authenticated using ((select auth.uid()) = owner_id);

create trigger templates_updated_at before update on public.templates
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Booth sessions (how the pictures were taken)
-- ---------------------------------------------------------------------
create table if not exists public.booth_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  capture_count smallint not null check (capture_count between 1 and 8),
  timer_seconds smallint not null check (timer_seconds in (5, 10, 15)),
  capture_mode text not null check (capture_mode in ('auto', 'manual')),
  facing_mode text check (facing_mode in ('user', 'environment')),
  replay_recorded boolean not null default false,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists booth_sessions_owner_idx on public.booth_sessions (owner_id);
alter table public.booth_sessions enable row level security;

create policy "Sessions: read own" on public.booth_sessions
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Sessions: insert own" on public.booth_sessions
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Sessions: delete own" on public.booth_sessions
  for delete to authenticated using ((select auth.uid()) = owner_id);

-- ---------------------------------------------------------------------
-- Creations (finished photo strips). slug = permanent QR id.
-- ---------------------------------------------------------------------
create table if not exists public.creations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique default public.generate_slug(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id uuid references public.booth_sessions (id) on delete set null,
  title text check (char_length(title) <= 80),
  caption text check (char_length(caption) <= 140),
  template_id text not null,
  layout_id text not null,
  filter_id text not null,
  design jsonb not null default '{}'::jsonb,
  visibility text not null default 'unlisted' check (visibility in ('unlisted', 'private')),
  allow_download boolean not null default true,
  status text not null default 'processing' check (status in ('processing', 'ready', 'failed')),
  strip_path text,
  strip_width integer,
  strip_height integer,
  strip_bytes integer,
  photo_count smallint not null default 0 check (photo_count between 0 and 8),
  has_replay boolean not null default false,
  replay jsonb,
  replay_mirrored boolean not null default false,
  view_count integer not null default 0,
  scan_count integer not null default 0,
  last_viewed_at timestamptz,
  captured_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists creations_owner_idx on public.creations (owner_id, created_at desc);
alter table public.creations enable row level security;

-- Only the owner can read rows directly. Visitors use get_memory().
create policy "Creations: read own" on public.creations
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Creations: insert own" on public.creations
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Creations: update own" on public.creations
  for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "Creations: delete own" on public.creations
  for delete to authenticated using ((select auth.uid()) = owner_id);

-- Owners may not rewrite the slug, owner or counters.
revoke update on public.creations from anon, authenticated;
grant update (
  title, caption, design, visibility, allow_download, status,
  strip_path, strip_width, strip_height, strip_bytes,
  photo_count, has_replay, replay, replay_mirrored
) on public.creations to authenticated;

create trigger creations_updated_at before update on public.creations
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Photos (original captures that belong to a creation)
-- ---------------------------------------------------------------------
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  creation_id uuid not null references public.creations (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position smallint not null check (position between 0 and 7),
  storage_path text not null,
  width integer,
  height integer,
  taken_at timestamptz,
  created_at timestamptz not null default now(),
  unique (creation_id, position)
);

create index if not exists photos_creation_idx on public.photos (creation_id);
alter table public.photos enable row level security;

create policy "Photos: read own" on public.photos
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Photos: insert own" on public.photos
  for insert to authenticated with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.creations c where c.id = creation_id and c.owner_id = (select auth.uid()))
  );
create policy "Photos: delete own" on public.photos
  for delete to authenticated using ((select auth.uid()) = owner_id);

-- ---------------------------------------------------------------------
-- Public memory lookup (QR target). Never exposes owner_id.
-- ---------------------------------------------------------------------
create or replace function public.get_memory(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c public.creations;
  is_owner boolean;
begin
  select * into c from public.creations where slug = p_slug and status = 'ready';
  if not found then
    return null;
  end if;

  is_owner := (select auth.uid()) is not null and (select auth.uid()) = c.owner_id;

  if c.visibility = 'private' and not is_owner then
    return jsonb_build_object('private', true, 'slug', c.slug);
  end if;

  return jsonb_build_object(
    'id', c.id,
    'slug', c.slug,
    'title', c.title,
    'caption', c.caption,
    'template_id', c.template_id,
    'layout_id', c.layout_id,
    'filter_id', c.filter_id,
    'visibility', c.visibility,
    'allow_download', c.allow_download,
    'strip_path', c.strip_path,
    'strip_width', c.strip_width,
    'strip_height', c.strip_height,
    'photo_count', c.photo_count,
    'has_replay', c.has_replay,
    'replay', c.replay,
    'replay_mirrored', c.replay_mirrored,
    'view_count', c.view_count,
    'scan_count', c.scan_count,
    'captured_at', c.captured_at,
    'created_at', c.created_at,
    'is_owner', is_owner,
    'photos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'position', p.position, 'path', p.storage_path, 'width', p.width, 'height', p.height
      ) order by p.position)
      from public.photos p where p.creation_id = c.id
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.get_memory(text) from public;
grant execute on function public.get_memory(text) to anon, authenticated;

create or replace function public.register_view(p_slug text, p_source text default 'link')
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.creations
     set view_count = view_count + 1,
         scan_count = scan_count + case when p_source = 'qr' then 1 else 0 end,
         last_viewed_at = now()
   where slug = p_slug and status = 'ready' and visibility <> 'private';
$$;

revoke all on function public.register_view(text, text) from public;
grant execute on function public.register_view(text, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Storage: private bucket, owner-only folder policies
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'creations', 'creations', false, 52428800,
  array['image/png', 'image/jpeg', 'image/webp', 'video/webm', 'video/mp4']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "Storage: owners read own files" on storage.objects
  for select to authenticated
  using (bucket_id = 'creations' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Storage: owners upload own files" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'creations' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Storage: owners update own files" on storage.objects
  for update to authenticated
  using (bucket_id = 'creations' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'creations' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Storage: owners delete own files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'creations' and (storage.foldername(name))[1] = (select auth.uid())::text);
