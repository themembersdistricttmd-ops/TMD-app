-- TMD post controls and post location metadata.
alter table public.posts
  add column if not exists location_name text,
  add column if not exists location_address text,
  add column if not exists location_latitude double precision,
  add column if not exists location_longitude double precision;

-- Owners can read their own archived posts, while everyone else sees published posts only.
drop policy if exists "Artists view their own archived posts" on public.posts;
create policy "Artists view their own archived posts" on public.posts
for select to authenticated
using (
  author_id = (select auth.uid())
  and exists (
    select 1 from public.artist_profiles ap
    where ap.user_id = (select auth.uid()) and ap.status = 'active'
  )
);

-- Restore owner-only edit/archive/delete controls for approved artist accounts.
drop policy if exists "Artists update their own posts" on public.posts;
create policy "Artists update their own posts" on public.posts
for update to authenticated
using (
  author_id = (select auth.uid())
  and exists (
    select 1 from public.artist_profiles ap
    where ap.user_id = (select auth.uid()) and ap.status = 'active'
  )
)
with check (
  author_id = (select auth.uid())
  and status in ('published','hidden')
  and exists (
    select 1 from public.artist_profiles ap
    where ap.user_id = (select auth.uid()) and ap.status = 'active'
  )
);

drop policy if exists "Artists permanently delete their own posts" on public.posts;
create policy "Artists permanently delete their own posts" on public.posts
for delete to authenticated
using (
  author_id = (select auth.uid())
  and exists (
    select 1 from public.artist_profiles ap
    where ap.user_id = (select auth.uid()) and ap.status = 'active'
  )
);

grant select, insert, update, delete on public.posts to authenticated;
