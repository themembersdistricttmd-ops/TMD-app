-- Restore authenticated application privileges for owner-operated label workflows.
-- RLS policies remain the authorization boundary; grants only make the policies usable.

-- Artists may create pending submissions and read only their own submission records.
grant select, insert, update, delete on public.submissions to authenticated;

drop policy if exists "Authorized artists submit their own work" on public.submissions;
create policy "Authorized artists submit their own work"
on public.submissions
for insert to authenticated
with check (
  status = 'pending'
  and artist_id in (
    select ap.id
    from public.artist_profiles ap
    where ap.user_id = (select auth.uid())
      and ap.status = 'active'
  )
);

drop policy if exists "Artists view their own submissions" on public.submissions;
create policy "Artists view their own submissions"
on public.submissions
for select to authenticated
using (
  artist_id in (
    select ap.id
    from public.artist_profiles ap
    where ap.user_id = (select auth.uid())
  )
);

-- These tables already have owner-only RLS policies. Restore the SQL privileges
-- required for the owner dashboard to create, edit, publish, and manage records.
grant select, insert, update, delete on public.artist_profiles to authenticated;
grant select, insert, update, delete on public.events to authenticated;
grant select, insert, update, delete on public.announcements to authenticated;
grant select, insert, update, delete on public.producer_profiles to authenticated;
grant select, insert, update, delete on public.vip_members to authenticated;

-- Support requests are member-created, owner-reviewed, and owner-updated.
grant select, insert, update on public.support_requests to authenticated;

-- Preserve the existing security boundary for each table:
-- artist_profiles, events, announcements, producer_profiles and vip_members
-- retain their existing owner/artist/member RLS policies;
-- support_requests retains member-own and TMD-owner RLS policies;
-- submissions retains its existing TMD-owner policy plus the two artist policies above.
