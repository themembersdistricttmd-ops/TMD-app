-- TMD producer identity and catalog foundation.
-- Executive Producer accounts are linked to an auth user only after CEO approval.
-- The public profile can be featured before the account is claimed.

create table if not exists public.producer_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  slug text not null unique,
  producer_name text not null,
  role text not null default 'producer' check (role in ('executive_producer','producer')),
  title text not null default 'TMD Producer',
  bio text,
  photo_url text,
  cover_url text,
  is_verified boolean not null default false,
  status text not null default 'active' check (status in ('active','pending','suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.producer_beats (
  id uuid primary key default gen_random_uuid(),
  producer_id uuid not null references public.producer_profiles(id) on delete restrict,
  title text not null,
  description text,
  genre text,
  bpm integer check (bpm is null or bpm between 30 and 300),
  musical_key text,
  preview_url text,
  master_file_path text,
  artwork_url text,
  nonexclusive_price_cents integer check (nonexclusive_price_cents is null or nonexclusive_price_cents >= 0),
  exclusive_price_cents integer check (exclusive_price_cents is null or exclusive_price_cents >= 0),
  license_terms jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft','review','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists producer_beats_public_catalog_idx
  on public.producer_beats (producer_id, status, created_at desc);

alter table public.producer_profiles enable row level security;
alter table public.producer_beats enable row level security;

drop policy if exists "Active producer profiles are public" on public.producer_profiles;
create policy "Active producer profiles are public"
  on public.producer_profiles for select to anon, authenticated
  using (status = 'active');

drop policy if exists "Producer can read own profile" on public.producer_profiles;
create policy "Producer can read own profile"
  on public.producer_profiles for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Producer can update own profile" on public.producer_profiles;
create policy "Producer can update own profile"
  on public.producer_profiles for update to authenticated
  using (user_id = (select auth.uid()) and status = 'active')
  with check (user_id = (select auth.uid()) and status = 'active');

drop policy if exists "TMD admins manage producer profiles" on public.producer_profiles;
create policy "TMD admins manage producer profiles"
  on public.producer_profiles for all to authenticated
  using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));

drop policy if exists "Published beats are public" on public.producer_beats;
create policy "Published beats are public"
  on public.producer_beats for select to anon, authenticated
  using (
    status = 'published'
    and exists (select 1 from public.producer_profiles p where p.id = producer_id and p.status = 'active')
  );

drop policy if exists "Producer manages own beats" on public.producer_beats;
create policy "Producer manages own beats"
  on public.producer_beats for all to authenticated
  using (
    exists (select 1 from public.producer_profiles p
      where p.id = producer_id and p.user_id = (select auth.uid()) and p.status = 'active')
  )
  with check (
    exists (select 1 from public.producer_profiles p
      where p.id = producer_id and p.user_id = (select auth.uid()) and p.status = 'active')
  );

drop policy if exists "TMD admins manage producer beats" on public.producer_beats;
create policy "TMD admins manage producer beats"
  on public.producer_beats for all to authenticated
  using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));

grant select on public.producer_profiles to anon, authenticated;
grant select, update on public.producer_profiles to authenticated;
grant select on public.producer_beats to anon, authenticated;
grant insert, update, delete on public.producer_beats to authenticated;

insert into public.producer_profiles (slug, producer_name, role, title, bio, is_verified, status)
values (
  'vonnysinatra',
  'VonnySinatra',
  'executive_producer',
  'The Mastermind Behind the TMD Sound',
  'The creative force helping shape the sound and musical identity of The Members District.',
  true,
  'active'
)
on conflict (slug) do update set
  producer_name = excluded.producer_name,
  role = excluded.role,
  title = excluded.title,
  is_verified = true,
  status = 'active',
  updated_at = now();
