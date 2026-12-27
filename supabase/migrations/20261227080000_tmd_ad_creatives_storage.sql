-- TMD sponsor ad creative storage.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tmd-ad-creatives',
  'tmd-ad-creatives',
  true,
  524288000,
  array[
    'image/jpeg','image/png','image/webp','image/gif',
    'video/mp4','video/quicktime','video/webm',
    'audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/x-wav',
    'audio/ogg','audio/flac','audio/aiff','audio/x-aiff','audio/x-m4a'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "TMD admins upload ad creatives" on storage.objects;
create policy "TMD admins upload ad creatives"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'tmd-ad-creatives'
  and (storage.foldername(name))[1] = auth.uid()::text
  and is_tmd_admin()
);

drop policy if exists "TMD admins update ad creatives" on storage.objects;
create policy "TMD admins update ad creatives"
on storage.objects for update to authenticated
using (
  bucket_id = 'tmd-ad-creatives'
  and (storage.foldername(name))[1] = auth.uid()::text
  and is_tmd_admin()
)
with check (
  bucket_id = 'tmd-ad-creatives'
  and (storage.foldername(name))[1] = auth.uid()::text
  and is_tmd_admin()
);

drop policy if exists "TMD admins delete ad creatives" on storage.objects;
create policy "TMD admins delete ad creatives"
on storage.objects for delete to authenticated
using (
  bucket_id = 'tmd-ad-creatives'
  and (storage.foldername(name))[1] = auth.uid()::text
  and is_tmd_admin()
);

drop policy if exists "Public can view TMD ad creatives" on storage.objects;
create policy "Public can view TMD ad creatives"
on storage.objects for select to anon, authenticated
using (bucket_id = 'tmd-ad-creatives');
