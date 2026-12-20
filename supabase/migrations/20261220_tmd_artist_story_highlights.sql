create table if not exists public.artist_story_highlights (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.artist_profiles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 32),
  cover_url text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint artist_story_highlights_artist_owner_unique unique (id, artist_id, user_id)
);
create table if not exists public.artist_story_highlight_items (
  id uuid primary key default gen_random_uuid(),
  highlight_id uuid not null references public.artist_story_highlights(id) on delete cascade,
  artist_id uuid not null references public.artist_profiles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  media_url text not null,
  media_type text not null check (media_type in ('image','video')),
  storage_path text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists artist_story_highlights_artist_sort_idx on public.artist_story_highlights (artist_id, sort_order, created_at);
create index if not exists artist_story_highlights_user_id_idx on public.artist_story_highlights (user_id);
create index if not exists artist_story_highlight_items_highlight_sort_idx on public.artist_story_highlight_items (highlight_id, sort_order, created_at);
create index if not exists artist_story_highlight_items_artist_id_idx on public.artist_story_highlight_items (artist_id);
create index if not exists artist_story_highlight_items_user_id_idx on public.artist_story_highlight_items (user_id);
alter table public.artist_story_highlights enable row level security;
alter table public.artist_story_highlight_items enable row level security;
grant select on public.artist_story_highlights to anon, authenticated;
grant insert, update, delete on public.artist_story_highlights to authenticated;
grant select on public.artist_story_highlight_items to anon, authenticated;
grant insert, update, delete on public.artist_story_highlight_items to authenticated;
create policy "Artist highlights are publicly viewable" on public.artist_story_highlights for select to anon, authenticated using (
  exists (select 1 from public.artist_profiles ap where ap.id = artist_story_highlights.artist_id and ap.status = 'active' and ap.user_id = artist_story_highlights.user_id)
);
create policy "Approved artists create their own highlights" on public.artist_story_highlights for insert to authenticated with check (
  user_id = (select auth.uid()) and exists (select 1 from public.artist_profiles ap where ap.id = artist_story_highlights.artist_id and ap.user_id = (select auth.uid()) and ap.status = 'active')
);
create policy "Approved artists update their own highlights" on public.artist_story_highlights for update to authenticated using (
  user_id = (select auth.uid()) and exists (select 1 from public.artist_profiles ap where ap.id = artist_story_highlights.artist_id and ap.user_id = (select auth.uid()) and ap.status = 'active')
) with check (
  user_id = (select auth.uid()) and exists (select 1 from public.artist_profiles ap where ap.id = artist_story_highlights.artist_id and ap.user_id = (select auth.uid()) and ap.status = 'active')
);
create policy "Approved artists delete their own highlights" on public.artist_story_highlights for delete to authenticated using (
  user_id = (select auth.uid()) and exists (select 1 from public.artist_profiles ap where ap.id = artist_story_highlights.artist_id and ap.user_id = (select auth.uid()) and ap.status = 'active')
);
create policy "Highlight items are publicly viewable" on public.artist_story_highlight_items for select to anon, authenticated using (
  exists (select 1 from public.artist_story_highlights h join public.artist_profiles ap on ap.id = h.artist_id where h.id = artist_story_highlight_items.highlight_id and h.artist_id = artist_story_highlight_items.artist_id and h.user_id = artist_story_highlight_items.user_id and ap.status = 'active' and ap.user_id = h.user_id)
);
create policy "Approved artists add highlight items" on public.artist_story_highlight_items for insert to authenticated with check (
  user_id = (select auth.uid()) and exists (select 1 from public.artist_story_highlights h join public.artist_profiles ap on ap.id = h.artist_id where h.id = artist_story_highlight_items.highlight_id and h.artist_id = artist_story_highlight_items.artist_id and h.user_id = (select auth.uid()) and ap.user_id = (select auth.uid()) and ap.status = 'active')
);
create policy "Approved artists update highlight items" on public.artist_story_highlight_items for update to authenticated using (
  user_id = (select auth.uid()) and exists (select 1 from public.artist_profiles ap where ap.id = artist_story_highlight_items.artist_id and ap.user_id = (select auth.uid()) and ap.status = 'active')
) with check (
  user_id = (select auth.uid()) and exists (select 1 from public.artist_profiles ap where ap.id = artist_story_highlight_items.artist_id and ap.user_id = (select auth.uid()) and ap.status = 'active')
);
create policy "Approved artists delete highlight items" on public.artist_story_highlight_items for delete to authenticated using (
  user_id = (select auth.uid()) and exists (select 1 from public.artist_profiles ap where ap.id = artist_story_highlight_items.artist_id and ap.user_id = (select auth.uid()) and ap.status = 'active')
);
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tmd-artist-highlights', 'tmd-artist-highlights', true, 104857600, array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime','video/webm'])
on conflict (id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create policy "Public can view artist highlight media" on storage.objects for select to anon, authenticated using (bucket_id='tmd-artist-highlights');
create policy "Approved artists upload highlight media" on storage.objects for insert to authenticated with check (
  bucket_id='tmd-artist-highlights' and (storage.foldername(name))[1]=(select auth.uid()::text)
  and exists (select 1 from public.artist_profiles ap where ap.id::text=(storage.foldername(name))[2] and ap.user_id=(select auth.uid()) and ap.status='active')
);
create policy "Approved artists delete highlight media" on storage.objects for delete to authenticated using (
  bucket_id='tmd-artist-highlights' and (storage.foldername(name))[1]=(select auth.uid()::text)
  and exists (select 1 from public.artist_profiles ap where ap.id::text=(storage.foldername(name))[2] and ap.user_id=(select auth.uid()) and ap.status='active')
);
