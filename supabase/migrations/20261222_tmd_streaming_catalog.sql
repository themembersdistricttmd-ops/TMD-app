-- TMD Music catalog: expose only approved release metadata to the public app.
-- Audio bytes continue to be delivered through the existing signed-release endpoint.
-- This function deliberately returns no private submission paths or review metadata.

create or replace function public.tmd_list_music_catalog()
returns table (
  release_id uuid,
  title text,
  artist_name text,
  artist_id uuid,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    s.id,
    s.title,
    coalesce(nullif(ap.stage_name, ''), 'TMD Artist'),
    ap.id,
    s.created_at
  from public.submissions as s
  left join public.artist_profiles as ap on ap.id = s.artist_id
  where s.status = 'approved'
    and s.submission_type = 'song'
  order by s.created_at desc
  limit 250;
$$;

revoke all on function public.tmd_list_music_catalog() from public;
grant execute on function public.tmd_list_music_catalog() to anon, authenticated;
