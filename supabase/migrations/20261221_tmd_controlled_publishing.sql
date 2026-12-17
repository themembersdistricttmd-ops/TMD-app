-- TMD controlled-publishing permissions.
-- Members can discover and interact, but cannot publish posts, stories, or promotional uploads.
-- Only TMD owners (admin_users) and owner-authorized artist accounts may publish approved content.

alter table public.artist_profiles
  add column if not exists user_id uuid references auth.users(id) on delete set null;

create unique index if not exists artist_profiles_user_id_unique
  on public.artist_profiles(user_id) where user_id is not null;

-- Public/member publishing is disabled at the database boundary.
drop policy if exists "Members publish their own posts" on public.posts;
drop policy if exists "Members create their own stories" on public.story_items;
drop policy if exists "Members comment as themselves" on public.post_comments;
drop policy if exists "Members remove their own posts" on public.posts;
drop policy if exists "Members delete their own stories" on public.story_items;

revoke insert, update, delete on public.posts, public.story_items from anon, authenticated;
revoke insert, update, delete on public.post_comments from anon, authenticated;
revoke insert, update, delete on public.artist_profiles, public.submissions, public.events, public.announcements, public.pop_ups, public.merch_items from anon, authenticated;

-- Existing public content remains readable, but no member can create or edit it.
drop policy if exists "Admins manage artist_profiles" on public.artist_profiles;
drop policy if exists "Admins manage submissions" on public.submissions;
drop policy if exists "Admins manage events" on public.events;
drop policy if exists "Admins manage announcements" on public.announcements;

create policy "TMD owners manage artist profiles" on public.artist_profiles
for all to authenticated
using ((select public.is_tmd_admin()))
with check ((select public.is_tmd_admin()));

create policy "TMD owners manage submissions" on public.submissions
for all to authenticated
using ((select public.is_tmd_admin()))
with check ((select public.is_tmd_admin()));

create policy "Authorized artists submit their own work" on public.submissions
for insert to authenticated
with check (
  status = 'pending'
  and artist_id in (
    select ap.id from public.artist_profiles ap
    where ap.user_id = (select auth.uid()) and ap.status = 'active'
  )
);

create policy "Artists view their own submissions" on public.submissions
for select to authenticated
using (
  artist_id in (
    select ap.id from public.artist_profiles ap
    where ap.user_id = (select auth.uid())
  )
);

create policy "TMD owners manage events" on public.events
for all to authenticated
using ((select public.is_tmd_admin()))
with check ((select public.is_tmd_admin()));

create policy "TMD owners manage announcements" on public.announcements
for all to authenticated
using ((select public.is_tmd_admin()))
with check ((select public.is_tmd_admin()));

-- Pop-ups and gear are owner-published inventory only.
drop policy if exists "Admins manage pop ups" on public.pop_ups;
create policy "TMD owners manage pop ups" on public.pop_ups
for all to authenticated
using ((select public.is_tmd_admin()))
with check ((select public.is_tmd_admin()));
drop policy if exists "Admins manage merch" on public.merch_items;
create policy "TMD owners manage merch" on public.merch_items
for all to authenticated
using ((select public.is_tmd_admin()))
with check ((select public.is_tmd_admin()));

-- Artist account assignment is owner-only. The artist must already have a TMD member account.
create or replace function public.tmd_assign_artist_account(p_artist_id uuid, p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare target_user_id uuid;
begin
  if not (select public.is_tmd_admin()) then
    raise exception 'Only TMD owners can authorize artist accounts.';
  end if;
  select u.id into target_user_id
  from auth.users u
  where lower(u.email) = lower(trim(p_email))
  limit 1;
  if target_user_id is null then
    raise exception 'No TMD member account was found for that email. Have the artist register first.';
  end if;
  update public.artist_profiles
  set user_id = target_user_id
  where id = p_artist_id and status = 'active';
  if not found then
    raise exception 'Artist profile not found or not active.';
  end if;
end;
$$;
revoke all on function public.tmd_assign_artist_account(uuid,text) from public, anon;
grant execute on function public.tmd_assign_artist_account(uuid,text) to authenticated;

-- Members may not upload story media, even if an old story bucket exists.
drop policy if exists "Users upload their own TMD stories" on storage.objects;
drop policy if exists "Users delete their own TMD stories" on storage.objects;
drop policy if exists "TMD story uploads" on storage.objects;
drop policy if exists "TMD story deletes" on storage.objects;
drop policy if exists "Users can upload their own stories" on storage.objects;
drop policy if exists "Users can delete their own stories" on storage.objects;
drop policy if exists "Members upload their own TMD story media" on storage.objects;
drop policy if exists "Members delete their own TMD story media" on storage.objects;

-- Restore table privileges for trusted publishing roles; RLS above still limits who can act.
grant select, insert, update, delete on public.artist_profiles, public.submissions, public.events, public.announcements, public.pop_ups, public.merch_items to authenticated;
grant select on public.posts, public.post_likes, public.post_comments, public.story_items to anon, authenticated;
grant select, insert, delete on public.post_likes, public.member_follows to authenticated;
grant select, update on public.member_profiles to authenticated;


-- Private artist-submission storage. Object paths are prefixed by the authenticated artist user ID.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('tmd-artist-submissions','tmd-artist-submissions',false,524288000,
  array['audio/mpeg','audio/mp4','audio/wav','audio/x-wav','audio/aac','audio/flac','video/mp4','video/quicktime','video/webm'])
on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "TMD artists upload their own submissions" on storage.objects;
create policy "TMD artists upload their own submissions" on storage.objects
for insert to authenticated with check (
  bucket_id='tmd-artist-submissions'
  and (storage.foldername(name))[1]=(select auth.uid())::text
  and exists(select 1 from public.artist_profiles ap where ap.user_id=(select auth.uid()) and ap.status='active')
);
drop policy if exists "TMD artists and owners read submission files" on storage.objects;
create policy "TMD artists and owners read submission files" on storage.objects
for select to authenticated using (
  bucket_id='tmd-artist-submissions'
  and (
    (storage.foldername(name))[1]=(select auth.uid())::text
    or (select public.is_tmd_admin())
  )
);
drop policy if exists "TMD artists remove own unsubmitted files" on storage.objects;
create policy "TMD artists remove own unsubmitted files" on storage.objects
for delete to authenticated using (
  bucket_id='tmd-artist-submissions'
  and (storage.foldername(name))[1]=(select auth.uid())::text
  and exists(select 1 from public.artist_profiles ap where ap.user_id=(select auth.uid()) and ap.status='active')
);

grant select, insert, update, delete on public.submissions to authenticated;

-- Only the TMD owner manages the publishing catalog. Artist accounts may submit
-- pending song/video entries for owner review; they cannot publish directly.
