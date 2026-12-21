-- Instagram-style artist stories: visible for 24 hours, then automatically excluded.
create table if not exists public.artist_stories (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.artist_profiles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  media_url text not null,
  media_type text not null check (media_type in ('image','video')),
  storage_path text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);
create index if not exists artist_stories_active_artist_idx
  on public.artist_stories (artist_id, expires_at desc);
alter table public.artist_stories enable row level security;
drop policy if exists "Anyone can view active artist stories" on public.artist_stories;
create policy "Anyone can view active artist stories" on public.artist_stories
  for select using (expires_at > now());
drop policy if exists "Approved artists can create their own stories" on public.artist_stories;
create policy "Approved artists can create their own stories" on public.artist_stories
  for insert to authenticated with check (
    user_id = auth.uid() and exists (
      select 1 from public.artist_profiles a
      where a.id = artist_id and a.user_id = auth.uid() and a.status = 'active'
    )
  );
drop policy if exists "Artists can delete their own stories" on public.artist_stories;
create policy "Artists can delete their own stories" on public.artist_stories
  for delete to authenticated using (
    user_id = auth.uid() and exists (
      select 1 from public.artist_profiles a
      where a.id = artist_id and a.user_id = auth.uid() and a.status = 'active'
    )
  );
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tmd-artist-stories', 'tmd-artist-stories', true, 104857600,
  array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif','video/mp4','video/quicktime','video/webm'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "Public can view artist story media" on storage.objects;
create policy "Public can view artist story media" on storage.objects
  for select using (bucket_id = 'tmd-artist-stories');
drop policy if exists "Approved artists upload their own story media" on storage.objects;
create policy "Approved artists upload their own story media" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'tmd-artist-stories'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1 from public.artist_profiles a
      where a.id::text = (storage.foldername(name))[2]
        and a.user_id = auth.uid() and a.status = 'active'
    )
  );
drop policy if exists "Artists delete their own story media" on storage.objects;
create policy "Artists delete their own story media" on storage.objects
  for delete to authenticated using (
    bucket_id = 'tmd-artist-stories'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Expose only the intended story operations through the Data API.
grant select on public.artist_stories to anon, authenticated;
grant insert, delete on public.artist_stories to authenticated;

-- Keep RLS identity lookups init-plan cached and index both ownership lookups.
create index if not exists artist_stories_user_id_idx on public.artist_stories (user_id);
drop policy if exists "Approved artists can create their own stories" on public.artist_stories;
create policy "Approved artists can create their own stories" on public.artist_stories
  for insert to authenticated with check (
    user_id = (select auth.uid()) and exists (
      select 1 from public.artist_profiles a
      where a.id = artist_id and a.user_id = (select auth.uid()) and a.status = 'active'
    )
  );
drop policy if exists "Artists can delete their own stories" on public.artist_stories;
create policy "Artists can delete their own stories" on public.artist_stories
  for delete to authenticated using (
    user_id = (select auth.uid()) and exists (
      select 1 from public.artist_profiles a
      where a.id = artist_id and a.user_id = (select auth.uid()) and a.status = 'active'
    )
  );
