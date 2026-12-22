-- Link Vonny's approved producer profile to his existing authenticated account.
-- Producer role is independent of the public verification badge.
alter table public.producer_profiles
  add column if not exists account_email text;

update public.producer_profiles
set account_email = 'lifeofvonny@gmail.com',
    updated_at = now()
where slug = 'vonnysinatra'
  and (account_email is null or lower(account_email) = 'lifeofvonny@gmail.com');

create or replace function public.claim_tmd_producer_access()
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if v_user_id is null or v_email = '' then
    return false;
  end if;

  update public.producer_profiles
  set user_id = v_user_id,
      updated_at = now()
  where lower(coalesce(account_email, '')) = v_email
    and status = 'active'
    and (user_id is null or user_id = v_user_id);

  return found;
end;
$$;

revoke all on function public.claim_tmd_producer_access() from public;
grant execute on function public.claim_tmd_producer_access() to authenticated;
