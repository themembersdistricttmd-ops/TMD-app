-- TMD Music catalog: maintain a public, metadata-only catalog of approved audio.
-- Audio bytes remain private and are delivered through the signed-release endpoint.
-- The public table never exposes storage paths, review notes, or private submission data.

create table if not exists public.tmd_public_music_catalog (
  release_id uuid primary key references public.submissions(id) on delete cascade,
  title text not null,
  artist_name text not null,
  artist_id uuid,
  file_path text not null,
  created_at timestamptz not null
);

create index if not exists tmd_public_music_catalog_created_idx
  on public.tmd_public_music_catalog (created_at desc);

alter table public.tmd_public_music_catalog enable row level security;

drop policy if exists "Published TMD music catalog is publicly readable"
  on public.tmd_public_music_catalog;
create policy "Published TMD music catalog is publicly readable"
  on public.tmd_public_music_catalog
  for select to anon, authenticated
  using (true);

revoke all on public.tmd_public_music_catalog from anon, authenticated;
grant select on public.tmd_public_music_catalog to anon, authenticated;

drop policy if exists "Public can sign approved TMD music" on storage.objects;
create policy "Public can sign approved TMD music"
  on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'tmd-artist-submissions'
    and exists (
      select 1
      from public.tmd_public_music_catalog as catalog
      where catalog.file_path = storage.objects.name
    )
  );

create or replace function public.tmd_sync_public_music_catalog()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  artist_display_name text;
begin
  if tg_op = 'DELETE' then
    delete from public.tmd_public_music_catalog where release_id = old.id;
    return old;
  end if;

  if new.status = 'approved' and new.submission_type = 'song' and new.file_url is not null then
    select coalesce(nullif(ap.stage_name, ''), 'TMD Artist')
      into artist_display_name
      from public.artist_profiles as ap
      where ap.id = new.artist_id;

insert into public.tmd_public_music_catalog (
      release_id, title, artist_name, artist_id, file_path, created_at
    ) values (
      new.id, new.title, coalesce(artist_display_name, 'TMD Artist'), new.artist_id, new.file_url, new.created_at
    )
    on conflict (release_id) do update set
      title = excluded.title,
      artist_name = excluded.artist_name,
      artist_id = excluded.artist_id,
      file_path = excluded.file_path,
      created_at = excluded.created_at;
  else
    delete from public.tmd_public_music_catalog where release_id = new.id;
  end if;

  return new;
end;
$$;

revoke all on function public.tmd_sync_public_music_catalog() from public, anon, authenticated;

drop trigger if exists tmd_sync_public_music_catalog_after_submission_change
  on public.submissions;
create trigger tmd_sync_public_music_catalog_after_submission_change
  after insert or update or delete on public.submissions
  for each row execute function public.tmd_sync_public_music_catalog();

create or replace function public.tmd_sync_public_music_artist_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.tmd_public_music_catalog
  set artist_name = coalesce(nullif(new.stage_name, ''), 'TMD Artist')
  where artist_id = new.id;
  return new;
end;
$$;

revoke all on function public.tmd_sync_public_music_artist_name() from public, anon, authenticated;

drop trigger if exists tmd_sync_public_music_artist_name_after_profile_change
  on public.artist_profiles;
create trigger tmd_sync_public_music_artist_name_after_profile_change
  after update of stage_name on public.artist_profiles
  for each row execute function public.tmd_sync_public_music_artist_name();

insert into public.tmd_public_music_catalog (
  release_id, title, artist_name, artist_id, file_path, created_at
)
select
  s.id,
  s.title,
  coalesce(nullif(ap.stage_name, ''), 'TMD Artist'),
  s.artist_id,
  s.file_url,
  s.created_at
from public.submissions as s
left join public.artist_profiles as ap on ap.id = s.artist_id
where s.status = 'approved'
  and s.submission_type = 'song'
  and s.file_url is not null
on conflict (release_id) do update set
  title = excluded.title,
  artist_name = excluded.artist_name,
  artist_id = excluded.artist_id,
  file_path = excluded.file_path,
  created_at = excluded.created_at;
