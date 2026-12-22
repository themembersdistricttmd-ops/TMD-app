-- Link Vonny's approved producer profile to his existing authenticated account.
-- Do not store or expose the producer's login email in the public producer table.
-- The claim is restricted by RLS to this exact active profile and verified auth email.

create policy "Vonny can claim his active producer profile"
  on public.producer_profiles
  for update
  to authenticated
  using (
    slug = 'vonnysinatra'
    and status = 'active'
    and user_id is null
    and lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'lifeofvonny@gmail.com'
  )
  with check (
    slug = 'vonnysinatra'
    and status = 'active'
    and user_id = (select auth.uid())
    and lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'lifeofvonny@gmail.com'
  );

create or replace function public.claim_tmd_producer_access()
returns boolean
language plpgsql
security invoker
set search_path = public, auth
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if v_user_id is null or v_email <> 'lifeofvonny@gmail.com' then
    return false;
  end if;

  update public.producer_profiles
  set user_id = v_user_id,
      updated_at = now()
  where slug = 'vonnysinatra'
    and status = 'active'
    and (user_id is null or user_id = v_user_id);

  return found;
end;
$$;

revoke all on function public.claim_tmd_producer_access() from public;
grant execute on function public.claim_tmd_producer_access() to authenticated;
