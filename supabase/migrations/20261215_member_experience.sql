-- TMD member-facing experience: public published content and approved roster.
-- Run this once in Supabase SQL Editor before publishing pop-ups or gear.

create table if not exists public.pop_ups (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text default '',
  location text default '',
  event_date timestamptz,
  image_url text,
  status text not null default 'draft' check (status in ('draft','published','cancelled')),
  created_at timestamptz not null default now()
);

create table if not exists public.merch_items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text default '',
  price numeric(10,2),
  image_url text,
  product_url text,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now()
);

alter table public.pop_ups enable row level security;
alter table public.merch_items enable row level security;

-- Members can read only approved/published content.
drop policy if exists "Public can view active artists" on public.artist_profiles;
create policy "Public can view active artists" on public.artist_profiles
for select to anon, authenticated using (status = 'active');

drop policy if exists "Public can view approved submissions" on public.submissions;
create policy "Public can view approved submissions" on public.submissions
for select to anon, authenticated using (status = 'approved');

drop policy if exists "Public can view published events" on public.events;
create policy "Public can view published events" on public.events
for select to anon, authenticated using (status = 'published');

drop policy if exists "Public can view published announcements" on public.announcements;
create policy "Public can view published announcements" on public.announcements
for select to anon, authenticated using (published = true);

drop policy if exists "Public can view published pop ups" on public.pop_ups;
create policy "Public can view published pop ups" on public.pop_ups
for select to anon, authenticated using (status = 'published');

drop policy if exists "Admins manage pop ups" on public.pop_ups;
create policy "Admins manage pop ups" on public.pop_ups
for all to authenticated
using ((select public.is_tmd_admin()))
with check ((select public.is_tmd_admin()));

drop policy if exists "Public can view published merch" on public.merch_items;
create policy "Public can view published merch" on public.merch_items
for select to anon, authenticated using (status = 'published');

drop policy if exists "Admins manage merch" on public.merch_items;
create policy "Admins manage merch" on public.merch_items
for all to authenticated
using ((select public.is_tmd_admin()))
with check ((select public.is_tmd_admin()));

grant select on public.artist_profiles, public.submissions, public.events, public.announcements, public.pop_ups, public.merch_items to anon, authenticated;
grant all on public.pop_ups, public.merch_items to authenticated;
