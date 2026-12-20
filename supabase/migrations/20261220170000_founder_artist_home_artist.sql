-- Founder artist entitlements and centrally curated Home Artist.
alter table public.artist_profiles
  add column if not exists is_home_artist boolean not null default false;

create unique index if not exists artist_profiles_single_home_artist_idx
  on public.artist_profiles (is_home_artist)
  where is_home_artist = true;

create or replace function public.tmd_set_home_artist(p_artist_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not exists (
    select 1 from public.admin_users au
    where au.user_id = (select auth.uid())
  ) then
    raise exception 'Only TMD owners can select the Home Artist.';
  end if;

  if not exists (
    select 1 from public.artist_profiles ap
    where ap.id = p_artist_id and ap.status = 'active'
  ) then
    raise exception 'Choose an active TMD artist.';
  end if;

  update public.artist_profiles set is_home_artist = false
  where is_home_artist = true;

  update public.artist_profiles set is_home_artist = true
  where id = p_artist_id and status = 'active';
end;
$function$;

revoke all on function public.tmd_set_home_artist(uuid) from public, anon;
grant execute on function public.tmd_set_home_artist(uuid) to authenticated;

-- The verified TMD owner is also an active artist account, so Studio,
-- Creator Earnings, approved artist posting, and artist profile tools work.
insert into public.artist_profiles (user_id, stage_name, bio, status, is_home_artist)
select au.user_id, 'Wayne35', 'Founder & CEO of The Members District. Artist and producer.', 'active', true
from public.admin_users au
join public.member_profiles mp on mp.user_id = au.user_id
where lower(mp.username) = 'wayne35__'
on conflict (user_id) do update
set stage_name = 'Wayne35',
    status = 'active',
    bio = coalesce(nullif(public.artist_profiles.bio, ''), excluded.bio),
    is_home_artist = case
      when not exists (select 1 from public.artist_profiles where is_home_artist = true)
      then true
      else public.artist_profiles.is_home_artist
    end;
