-- The Pop-ups workspace was present in the app but its backing table was absent.
create table if not exists public.pop_ups (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 120),
  description text not null default '',
  location text not null default '',
  event_date timestamptz,
  image_url text,
  status text not null default 'draft' check (status in ('draft','published','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists pop_ups_status_event_date_idx
  on public.pop_ups (status, event_date asc nulls last);

alter table public.pop_ups enable row level security;

drop policy if exists "Published TMD pop-ups are public" on public.pop_ups;
create policy "Published TMD pop-ups are public"
on public.pop_ups
for select to anon, authenticated
using (status = 'published' or (select public.is_tmd_admin()));

drop policy if exists "TMD owners manage pop-ups" on public.pop_ups;
create policy "TMD owners manage pop-ups"
on public.pop_ups
for all to authenticated
using ((select public.is_tmd_admin()))
with check ((select public.is_tmd_admin()));

grant select on public.pop_ups to anon, authenticated;
grant insert, update, delete on public.pop_ups to authenticated;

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

-- Backfill likes and comments that existed before the notification triggers were installed.
-- Avoid self-notifications and avoid duplicating any notification already present.
insert into public.member_notifications (recipient_id, actor_id, type, post_id, created_at)
select p.author_id, l.user_id, 'post_like', l.post_id, l.created_at
from public.post_likes l
join public.posts p on p.id = l.post_id
where p.author_id is not null
  and p.author_id is distinct from l.user_id
  and not exists (
    select 1
    from public.member_notifications n
    where n.recipient_id = p.author_id
      and n.actor_id = l.user_id
      and n.type = 'post_like'
      and n.post_id = l.post_id
  );

insert into public.member_notifications (recipient_id, actor_id, type, post_id, created_at)
select p.author_id, c.author_id, 'post_comment', c.post_id, c.created_at
from public.post_comments c
join public.posts p on p.id = c.post_id
where p.author_id is not null
  and p.author_id is distinct from c.author_id
  and not exists (
    select 1
    from public.member_notifications n
    where n.recipient_id = p.author_id
      and n.actor_id = c.author_id
      and n.type = 'post_comment'
      and n.post_id = c.post_id
  );
