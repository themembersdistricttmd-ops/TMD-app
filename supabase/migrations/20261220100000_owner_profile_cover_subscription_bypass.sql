-- Allow TMD owners to change profile covers without a VIP subscription.
-- Regular members must still have an active VIP membership.
create or replace function public.enforce_subscriber_profile_cover()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  if new.cover_url is distinct from old.cover_url
     and not exists (
       select 1
       from public.admin_users au
       where au.user_id = (select auth.uid())
     )
     and not exists (
       select 1
       from public.vip_members vm
       where lower(vm.email) = lower((select auth.jwt() ->> 'email'))
         and vm.status = 'active'
     )
  then
    raise exception 'An active TMD subscription is required to change a profile cover photo.';
  end if;
  return new;
end;
$function$;
