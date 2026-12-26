-- Optional photo/video media for standalone Artist Thoughts cards.
alter table public.artist_thoughts
  alter column body drop not null,
  add column if not exists media_url text,
  add column if not exists media_type text,
  add column if not exists storage_path text;

alter table public.artist_thoughts
  drop constraint if exists artist_thoughts_body_check,
  drop constraint if exists artist_thoughts_body_or_media_check,
  drop constraint if exists artist_thoughts_media_type_check;

alter table public.artist_thoughts
  add constraint artist_thoughts_body_or_media_check
  check (
    (body is not null and char_length(trim(body)) between 1 and 500)
    or media_url is not null
  ),
  add constraint artist_thoughts_media_type_check
  check (media_type is null or media_type in ('image', 'video'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tmd-thoughts',
  'tmd-thoughts',
  true,
  104857600,
  array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif','image/avif','video/mp4','video/quicktime','video/webm','video/x-m4v','video/3gpp']
)
on conflict (id) do update
set public = true,
    file_size_limit = 104857600,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "TMD thought media is publicly viewable" on storage.objects;
create policy "TMD thought media is publicly viewable"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'tmd-thoughts');

drop policy if exists "Active artists upload their own thought media" on storage.objects;
create policy "Active artists upload their own thought media"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'tmd-thoughts'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.artist_profiles ap
    where ap.user_id = (select auth.uid()) and ap.status = 'active'
  )
);

drop policy if exists "Active artists delete their own thought media" on storage.objects;
create policy "Active artists delete their own thought media"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'tmd-thoughts'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.artist_profiles ap
    where ap.user_id = (select auth.uid()) and ap.status = 'active'
  )
);
