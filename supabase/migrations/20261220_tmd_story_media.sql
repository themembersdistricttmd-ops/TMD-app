-- TMD Stories: camera/gallery media support.
-- Apply after 20261217_social_beta.sql in the Supabase SQL editor.

alter table public.story_items
  alter column body drop not null,
  add column if not exists media_url text,
  add column if not exists media_type text;

alter table public.story_items
  drop constraint if exists story_items_body_check;

alter table public.story_items
  add constraint story_items_body_or_media_check
  check (
    (body is not null and char_length(body) between 1 and 500)
    or media_url is not null
  );

alter table public.story_items
  add constraint story_items_media_type_check
  check (media_type is null or media_type in ('image', 'video'));

-- Public read bucket so active story media can be played by members.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tmd-stories',
  'tmd-stories',
  true,
  52428800,
  array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime','video/webm']
)
on conflict (id) do update
set public = true,
    file_size_limit = 52428800,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "TMD story media is publicly viewable" on storage.objects;
create policy "TMD story media is publicly viewable"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'tmd-stories');

drop policy if exists "Members upload their own TMD story media" on storage.objects;
create policy "Members upload their own TMD story media"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'tmd-stories'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Members delete their own TMD story media" on storage.objects;
create policy "Members delete their own TMD story media"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'tmd-stories'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
