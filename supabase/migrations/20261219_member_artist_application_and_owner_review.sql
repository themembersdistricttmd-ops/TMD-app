-- Authenticated member artist applications and owner-controlled verification.
alter table public.artist_applications
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

create index if not exists artist_applications_user_created_idx
  on public.artist_applications(user_id, created_at desc);

create unique index if not exists artist_applications_one_pending_per_user
  on public.artist_applications(user_id)
  where user_id is not null and status = 'pending';

drop policy if exists "Public can submit artist applications" on public.artist_applications;
drop policy if exists "Members submit their own artist applications" on public.artist_applications;
create policy "Members submit their own artist applications"
on public.artist_applications
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and lower(email) = lower(coalesce((select auth.jwt() ->> 'email'), ''))
  and status = 'pending'
);

drop policy if exists "Members view their own artist applications" on public.artist_applications;
create policy "Members view their own artist applications"
on public.artist_applications
for select to authenticated
using (user_id = (select auth.uid()));

create or replace function public.tmd_review_artist_application(
  p_application_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  application_row public.artist_applications%rowtype;
begin
  if not (select public.is_tmd_admin()) then
    raise exception 'Only TMD owners can review artist applications.';
  end if;

  if p_status not in ('approved', 'rejected') then
    raise exception 'Invalid application decision.';
  end if;

  select * into application_row
  from public.artist_applications
  where id = p_application_id
  for update;

  if not found then
    raise exception 'Artist application not found.';
  end if;

  if application_row.status <> 'pending' then
    raise exception 'This application has already been reviewed.';
  end if;

  if p_status = 'approved' then
    if application_row.user_id is null then
      raise exception 'This application is not linked to a member account.';
    end if;

    insert into public.artist_profiles(user_id, stage_name, bio, status)
    values (
      application_row.user_id,
      application_row.artist_name,
      coalesce(application_row.bio, ''),
      'active'
    );
  end if;

  update public.artist_applications
  set status = p_status
  where id = p_application_id;
end;
$$;

revoke all on function public.tmd_review_artist_application(uuid,text) from public, anon;
grant execute on function public.tmd_review_artist_application(uuid,text) to authenticated;
