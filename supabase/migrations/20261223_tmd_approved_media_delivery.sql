-- Public playback for approved TMD releases while keeping the submission bucket private.
-- Apply after 20261221_tmd_controlled_publishing.sql.

grant select on public.submissions to anon, authenticated;

drop policy if exists "Public can view approved TMD releases" on public.submissions;
create policy "Public can view approved TMD releases"
on public.submissions
for select to anon, authenticated
using (status = 'approved');

-- Supabase Storage checks SELECT permission before issuing a signed URL.
-- Only objects whose matching submission has been approved are readable for signing.
drop policy if exists "Public can read approved TMD release objects" on storage.objects;
create policy "Public can read approved TMD release objects"
on storage.objects
for select to anon, authenticated
using (
  bucket_id = 'tmd-artist-submissions'
  and exists (
    select 1
    from public.submissions s
    where s.file_url = storage.objects.name
      and s.status = 'approved'
  )
);
