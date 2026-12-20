-- Approved TMD artists receive the same District perks as active VIP members.
-- This is an entitlement check, not a paid-subscription record.
create or replace function public.tmd_has_district_perks()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select
    exists (
      select 1
      from public.admin_users au
      where au.user_id = (select auth.uid())
    )
    or exists (
      select 1
      from public.vip_members vm
      where lower(vm.email) = lower((select auth.jwt() ->> 'email'))
        and vm.status = 'active'
    )
    or exists (
      select 1
      from public.artist_profiles ap
      where ap.user_id = (select auth.uid())
        and ap.status = 'active'
    );
$function$;

revoke all on function public.tmd_has_district_perks() from public, anon;
grant execute on function public.tmd_has_district_perks() to authenticated;

create or replace function public.enforce_subscriber_profile_cover()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  if new.cover_url is distinct from old.cover_url
     and not (select public.tmd_has_district_perks())
  then
    raise exception 'An active TMD VIP membership or approved TMD artist status is required to change a profile cover photo.';
  end if;
  return new;
end;
$function$;

drop policy if exists "Active subscribers upload own profile covers" on storage.objects;
drop policy if exists "Active subscribers view own profile cover objects" on storage.objects;
drop policy if exists "Active subscribers update own profile covers" on storage.objects;
drop policy if exists "Active subscribers delete own profile covers" on storage.objects;

create policy "District artists and VIP members upload own profile covers"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'member-covers'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select public.tmd_has_district_perks())
);

create policy "District artists and VIP members view own profile covers"
on storage.objects for select to authenticated
using (
  bucket_id = 'member-covers'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select public.tmd_has_district_perks())
);

create policy "District artists and VIP members update own profile covers"
on storage.objects for update to authenticated
using (
  bucket_id = 'member-covers'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select public.tmd_has_district_perks())
)
with check (
  bucket_id = 'member-covers'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select public.tmd_has_district_perks())
);

create policy "District artists and VIP members delete own profile covers"
on storage.objects for delete to authenticated
using (
  bucket_id = 'member-covers'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select public.tmd_has_district_perks())
);
