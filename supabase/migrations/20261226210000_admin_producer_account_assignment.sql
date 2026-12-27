-- CEO-controlled assignment of an existing TMD member login to an approved producer profile.
-- This keeps producer identity separate from artist applications and CEO administration.

create or replace function public.tmd_admin_list_assignable_accounts()
returns table (
  user_id uuid,
  email text,
  display_name text,
  username text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not exists (
    select 1 from public.admin_users a where a.user_id = auth.uid()
  ) then
    raise exception 'TMD admin access required' using errcode = '42501';
  end if;

  return query
  select
    u.id,
    u.email::text,
    coalesce(nullif(mp.display_name, ''), nullif(mp.username, ''), u.email)::text,
    mp.username,
    u.created_at
  from auth.users u
  left join public.member_profiles mp on mp.user_id = u.id
  where not exists (select 1 from public.admin_users a where a.user_id = u.id)
  order by coalesce(mp.display_name, mp.username, u.email) asc;
end;
$$;

create or replace function public.tmd_admin_assign_producer_account(
  p_producer_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_old_user_id uuid;
  v_producer_role text;
  v_profile_status text;
begin
  if not exists (
    select 1 from public.admin_users a where a.user_id = auth.uid()
  ) then
    raise exception 'TMD admin access required' using errcode = '42501';
  end if;

  select user_id, role, status
    into v_old_user_id, v_producer_role, v_profile_status
  from public.producer_profiles
  where id = p_producer_id
  for update;

  if not found then
    raise exception 'Producer profile not found';
  end if;

  if v_profile_status <> 'active' then
    raise exception 'Only active producer profiles can be assigned';
  end if;

  if p_user_id is not null then
    if not exists (select 1 from auth.users u where u.id = p_user_id) then
      raise exception 'Selected member account was not found';
    end if;
    if exists (select 1 from public.admin_users a where a.user_id = p_user_id) then
      raise exception 'CEO/admin accounts cannot be reassigned as producer accounts';
    end if;
    if exists (
      select 1 from public.producer_profiles p
      where p.user_id = p_user_id and p.id <> p_producer_id
    ) then
      raise exception 'This account is already assigned to another producer';
    end if;
  end if;

  update public.producer_profiles
  set user_id = p_user_id, updated_at = now()
  where id = p_producer_id;

  if v_old_user_id is not null and v_old_user_id is distinct from p_user_id then
    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
      - 'role' - 'account_type' - 'producer_profile_id'
    where id = v_old_user_id
      and raw_app_meta_data ->> 'producer_profile_id' = p_producer_id::text;
  end if;

  if p_user_id is not null then
    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) ||
      jsonb_build_object(
        'role', v_producer_role,
        'account_type', 'producer',
        'producer_profile_id', p_producer_id::text
      )
    where id = p_user_id;
  end if;
end;
$$;

revoke all on function public.tmd_admin_list_assignable_accounts() from public;
revoke all on function public.tmd_admin_assign_producer_account(uuid, uuid) from public;
grant execute on function public.tmd_admin_list_assignable_accounts() to authenticated;
grant execute on function public.tmd_admin_assign_producer_account(uuid, uuid) to authenticated;
