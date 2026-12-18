-- TMD one-run security setup: controlled publishing + approved public media delivery.
-- Paste this entire file into Supabase SQL Editor and run it as ONE statement.
-- This intentionally replaces only the named legacy policies listed below.
DO $tmd_full_setup$
BEGIN
  EXECUTE $tmd_stmt_1$
-- TMD controlled-publishing permissions.
-- Members can discover and interact, but cannot publish posts, stories, or promotional uploads.
-- Only TMD owners (admin_users) and owner-authorized artist accounts may publish approved content.

alter table public.artist_profiles
  add column if not exists user_id uuid references auth.users(id) on delete set null
  $tmd_stmt_1$;

  EXECUTE $tmd_stmt_2$
create unique index if not exists artist_profiles_user_id_unique
  on public.artist_profiles(user_id) where user_id is not null
  $tmd_stmt_2$;

  EXECUTE $tmd_stmt_3$
-- Public/member publishing is disabled at the database boundary.
drop policy if exists "Members publish their own posts" on public.posts
  $tmd_stmt_3$;

  EXECUTE $tmd_stmt_4$
drop policy if exists "Members create their own stories" on public.story_items
  $tmd_stmt_4$;

  EXECUTE $tmd_stmt_5$
drop policy if exists "Members comment as themselves" on public.post_comments
  $tmd_stmt_5$;

  EXECUTE $tmd_stmt_6$
drop policy if exists "Members remove their own posts" on public.posts
  $tmd_stmt_6$;

  EXECUTE $tmd_stmt_7$
drop policy if exists "Members delete their own stories" on public.story_items
  $tmd_stmt_7$;

  EXECUTE $tmd_stmt_8$
revoke insert, update, delete on public.posts, public.story_items from anon, authenticated
  $tmd_stmt_8$;

  EXECUTE $tmd_stmt_9$
revoke insert, update, delete on public.post_comments from anon, authenticated
  $tmd_stmt_9$;

  EXECUTE $tmd_stmt_10$
revoke insert, update, delete on public.artist_profiles, public.submissions, public.events, public.announcements, public.pop_ups, public.merch_items from anon, authenticated
  $tmd_stmt_10$;

  EXECUTE $tmd_stmt_11$
-- Existing public content remains readable, but no member can create or edit it.
drop policy if exists "Admins manage artist_profiles" on public.artist_profiles
  $tmd_stmt_11$;

  EXECUTE $tmd_stmt_12$
drop policy if exists "Admins manage submissions" on public.submissions
  $tmd_stmt_12$;

  EXECUTE $tmd_stmt_13$
drop policy if exists "Admins manage events" on public.events
  $tmd_stmt_13$;

  EXECUTE $tmd_stmt_14$
drop policy if exists "Admins manage announcements" on public.announcements
  $tmd_stmt_14$;

  EXECUTE $tmd_stmt_15$
create policy "TMD owners manage artist profiles" on public.artist_profiles
for all to authenticated
using ((select public.is_tmd_admin()))
with check ((select public.is_tmd_admin()))
  $tmd_stmt_15$;

  EXECUTE $tmd_stmt_16$
create policy "TMD owners manage submissions" on public.submissions
for all to authenticated
using ((select public.is_tmd_admin()))
with check ((select public.is_tmd_admin()))
  $tmd_stmt_16$;

  EXECUTE $tmd_stmt_17$
create policy "Authorized artists submit their own work" on public.submissions
for insert to authenticated
with check (
  status = 'pending'
  and artist_id in (
    select ap.id from public.artist_profiles ap
    where ap.user_id = (select auth.uid()) and ap.status = 'active'
  )
)
  $tmd_stmt_17$;

  EXECUTE $tmd_stmt_18$
create policy "Artists view their own submissions" on public.submissions
for select to authenticated
using (
  artist_id in (
    select ap.id from public.artist_profiles ap
    where ap.user_id = (select auth.uid())
  )
)
  $tmd_stmt_18$;

  EXECUTE $tmd_stmt_19$
create policy "TMD owners manage events" on public.events
for all to authenticated
using ((select public.is_tmd_admin()))
with check ((select public.is_tmd_admin()))
  $tmd_stmt_19$;

  EXECUTE $tmd_stmt_20$
create policy "TMD owners manage announcements" on public.announcements
for all to authenticated
using ((select public.is_tmd_admin()))
with check ((select public.is_tmd_admin()))
  $tmd_stmt_20$;

  EXECUTE $tmd_stmt_21$
-- Pop-ups and gear are owner-published inventory only.
drop policy if exists "Admins manage pop ups" on public.pop_ups
  $tmd_stmt_21$;

  EXECUTE $tmd_stmt_22$
create policy "TMD owners manage pop ups" on public.pop_ups
for all to authenticated
using ((select public.is_tmd_admin()))
with check ((select public.is_tmd_admin()))
  $tmd_stmt_22$;

  EXECUTE $tmd_stmt_23$
drop policy if exists "Admins manage merch" on public.merch_items
  $tmd_stmt_23$;

  EXECUTE $tmd_stmt_24$
create policy "TMD owners manage merch" on public.merch_items
for all to authenticated
using ((select public.is_tmd_admin()))
with check ((select public.is_tmd_admin()))
  $tmd_stmt_24$;

  EXECUTE $tmd_stmt_25$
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
$$
  $tmd_stmt_25$;

  EXECUTE $tmd_stmt_26$
revoke all on function public.tmd_assign_artist_account(uuid,text) from public, anon
  $tmd_stmt_26$;

  EXECUTE $tmd_stmt_27$
grant execute on function public.tmd_assign_artist_account(uuid,text) to authenticated
  $tmd_stmt_27$;

  EXECUTE $tmd_stmt_28$
-- Members may not upload story media, even if an old story bucket exists.
drop policy if exists "Users upload their own TMD stories" on storage.objects
  $tmd_stmt_28$;

  EXECUTE $tmd_stmt_29$
drop policy if exists "Users delete their own TMD stories" on storage.objects
  $tmd_stmt_29$;

  EXECUTE $tmd_stmt_30$
drop policy if exists "TMD story uploads" on storage.objects
  $tmd_stmt_30$;

  EXECUTE $tmd_stmt_31$
drop policy if exists "TMD story deletes" on storage.objects
  $tmd_stmt_31$;

  EXECUTE $tmd_stmt_32$
drop policy if exists "Users can upload their own stories" on storage.objects
  $tmd_stmt_32$;

  EXECUTE $tmd_stmt_33$
drop policy if exists "Users can delete their own stories" on storage.objects
  $tmd_stmt_33$;

  EXECUTE $tmd_stmt_34$
drop policy if exists "Members upload their own TMD story media" on storage.objects
  $tmd_stmt_34$;

  EXECUTE $tmd_stmt_35$
drop policy if exists "Members delete their own TMD story media" on storage.objects
  $tmd_stmt_35$;

  EXECUTE $tmd_stmt_36$
-- Restore table privileges for trusted publishing roles; RLS above still limits who can act.
grant select, insert, update, delete on public.artist_profiles, public.submissions, public.events, public.announcements, public.pop_ups, public.merch_items to authenticated
  $tmd_stmt_36$;

  EXECUTE $tmd_stmt_37$
grant select on public.posts, public.post_likes, public.post_comments, public.story_items to anon, authenticated
  $tmd_stmt_37$;

  EXECUTE $tmd_stmt_38$
grant select, insert, delete on public.post_likes, public.member_follows to authenticated
  $tmd_stmt_38$;

  EXECUTE $tmd_stmt_39$
grant select, update on public.member_profiles to authenticated
  $tmd_stmt_39$;

  EXECUTE $tmd_stmt_40$
-- Private artist-submission storage. Object paths are prefixed by the authenticated artist user ID.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('tmd-artist-submissions','tmd-artist-submissions',false,524288000,
  array['audio/mpeg','audio/mp4','audio/wav','audio/x-wav','audio/aac','audio/flac','video/mp4','video/quicktime','video/webm'])
on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types
  $tmd_stmt_40$;

  EXECUTE $tmd_stmt_41$
drop policy if exists "TMD artists upload their own submissions" on storage.objects
  $tmd_stmt_41$;

  EXECUTE $tmd_stmt_42$
create policy "TMD artists upload their own submissions" on storage.objects
for insert to authenticated with check (
  bucket_id='tmd-artist-submissions'
  and (storage.foldername(name))[1]=(select auth.uid())::text
  and exists(select 1 from public.artist_profiles ap where ap.user_id=(select auth.uid()) and ap.status='active')
)
  $tmd_stmt_42$;

  EXECUTE $tmd_stmt_43$
drop policy if exists "TMD artists and owners read submission files" on storage.objects
  $tmd_stmt_43$;

  EXECUTE $tmd_stmt_44$
create policy "TMD artists and owners read submission files" on storage.objects
for select to authenticated using (
  bucket_id='tmd-artist-submissions'
  and (
    (storage.foldername(name))[1]=(select auth.uid())::text
    or (select public.is_tmd_admin())
  )
)
  $tmd_stmt_44$;

  EXECUTE $tmd_stmt_45$
drop policy if exists "TMD artists remove own unsubmitted files" on storage.objects
  $tmd_stmt_45$;

  EXECUTE $tmd_stmt_46$
create policy "TMD artists remove own unsubmitted files" on storage.objects
for delete to authenticated using (
  bucket_id='tmd-artist-submissions'
  and (storage.foldername(name))[1]=(select auth.uid())::text
  and exists(select 1 from public.artist_profiles ap where ap.user_id=(select auth.uid()) and ap.status='active')
)
  $tmd_stmt_46$;

  EXECUTE $tmd_stmt_47$
grant select, insert, update, delete on public.submissions to authenticated
  $tmd_stmt_47$;

  EXECUTE $tmd_stmt_48$
-- Only the TMD owner manages the publishing catalog. Artist accounts may submit
-- pending song/video entries for owner review; they cannot publish directly.
  $tmd_stmt_48$;

  -- Approved media delivery: public playback does not expose submission rows.
  EXECUTE $tmd_media$
-- TMD approved-media delivery without public access to submission records.
-- Apply after 20261221_tmd_controlled_publishing.sql.
-- This entire migration is one DO statement for the Supabase SQL Editor.

DO $tmd_migration$
BEGIN
  EXECUTE $cmd$
    DROP POLICY IF EXISTS "Public can view approved TMD releases"
    ON public.submissions
  $cmd$;

  EXECUTE 'REVOKE SELECT ON public.submissions FROM anon';

  EXECUTE $cmd$
    CREATE OR REPLACE FUNCTION public.tmd_get_approved_release(p_release_id uuid)
    RETURNS TABLE(file_url text)
    LANGUAGE sql
    STABLE
    SECURITY DEFINER
    SET search_path = ''
    AS $function$
      SELECT s.file_url
      FROM public.submissions AS s
      WHERE s.id = p_release_id
        AND s.status = 'approved'
        AND s.file_url IS NOT NULL
      LIMIT 1
    $function$
  $cmd$;

  EXECUTE 'REVOKE ALL ON FUNCTION public.tmd_get_approved_release(uuid) FROM PUBLIC';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.tmd_get_approved_release(uuid) TO anon, authenticated';

  EXECUTE $cmd$
    CREATE OR REPLACE FUNCTION public.tmd_is_approved_release_object(p_object_name text)
    RETURNS boolean
    LANGUAGE sql
    STABLE
    SECURITY DEFINER
    SET search_path = ''
    AS $function$
      SELECT EXISTS (
        SELECT 1
        FROM public.submissions AS s
        WHERE s.file_url = p_object_name
          AND s.status = 'approved'
      )
    $function$
  $cmd$;

  EXECUTE 'REVOKE ALL ON FUNCTION public.tmd_is_approved_release_object(text) FROM PUBLIC';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.tmd_is_approved_release_object(text) TO anon, authenticated';

  EXECUTE $cmd$
    DROP POLICY IF EXISTS "Public can read approved TMD release objects"
    ON storage.objects
  $cmd$;

  EXECUTE $cmd$
    CREATE POLICY "Public can read approved TMD release objects"
    ON storage.objects
    FOR SELECT
    TO anon, authenticated
    USING (
      bucket_id = 'tmd-artist-submissions'
      AND public.tmd_is_approved_release_object(name)
    )
  $cmd$;
END
$tmd_migration$;
  $tmd_media$;
END
$tmd_full_setup$;