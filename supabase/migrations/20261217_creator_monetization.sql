-- TMD creator monetization foundation.
-- This stores verified earning activity and payout statements. It deliberately does
-- not invent rates or calculate money until TMD has approved rights, revenue rules,
-- and a trusted server-side event processor/payment provider.
--
-- Apply after 20261221_tmd_controlled_publishing.sql in the Supabase SQL editor.

create table if not exists public.creator_earning_events (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.artist_profiles(id) on delete restrict,
  submission_id uuid references public.submissions(id) on delete set null,
  event_type text not null check (event_type in ('music_stream','episode_view','sponsorship')),
  event_key text not null unique,
  quantity integer not null default 1 check (quantity > 0),
  qualified_watch_seconds integer not null default 0 check (qualified_watch_seconds >= 0),
  gross_revenue_cents bigint not null default 0 check (gross_revenue_cents >= 0),
  creator_earning_cents bigint not null default 0 check (creator_earning_cents >= 0),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  source text not null default 'tmd_server',
  occurred_at timestamptz not null default now(),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists creator_earning_events_artist_period_idx
  on public.creator_earning_events (artist_id, occurred_at desc);
create index if not exists creator_earning_events_type_status_idx
  on public.creator_earning_events (event_type, status, occurred_at desc);

create table if not exists public.creator_monthly_statements (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.artist_profiles(id) on delete restrict,
  period_start date not null,
  period_end date not null,
  music_stream_earnings_cents bigint not null default 0 check (music_stream_earnings_cents >= 0),
  episode_view_earnings_cents bigint not null default 0 check (episode_view_earnings_cents >= 0),
  sponsorship_earnings_cents bigint not null default 0 check (sponsorship_earnings_cents >= 0),
  adjustments_cents bigint not null default 0,
  total_earnings_cents bigint not null default 0,
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'draft' check (status in ('draft','published','superseded')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique (artist_id, period_start, period_end),
  check (period_end >= period_start)
);

create table if not exists public.creator_payouts (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.artist_profiles(id) on delete restrict,
  statement_id uuid references public.creator_monthly_statements(id) on delete set null,
  amount_cents bigint not null check (amount_cents > 0),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'pending' check (status in ('pending','processing','paid','failed','cancelled')),
  provider text,
  provider_transfer_id text unique,
  failure_reason text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create index if not exists creator_payouts_artist_created_idx
  on public.creator_payouts (artist_id, created_at desc);

create table if not exists public.creator_sponsorships (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.artist_profiles(id) on delete restrict,
  title text not null,
  sponsor_name text not null,
  campaign_reference text,
  gross_fee_cents bigint not null default 0 check (gross_fee_cents >= 0),
  creator_share_cents bigint not null default 0 check (creator_share_cents >= 0),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'proposed' check (status in ('proposed','approved','active','completed','cancelled')),
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at >= starts_at)
);

alter table public.creator_earning_events enable row level security;
alter table public.creator_monthly_statements enable row level security;
alter table public.creator_payouts enable row level security;
alter table public.creator_sponsorships enable row level security;

drop policy if exists "Artists read their own earning events" on public.creator_earning_events;
create policy "Artists read their own earning events" on public.creator_earning_events
for select to authenticated using (
  exists (select 1 from public.artist_profiles ap
    where ap.id = creator_earning_events.artist_id and ap.user_id = (select auth.uid()))
  or (select public.is_tmd_admin())
);

drop policy if exists "Artists read their own monthly statements" on public.creator_monthly_statements;
create policy "Artists read their own monthly statements" on public.creator_monthly_statements
for select to authenticated using (
  exists (select 1 from public.artist_profiles ap
    where ap.id = creator_monthly_statements.artist_id and ap.user_id = (select auth.uid()))
  or (select public.is_tmd_admin())
);

drop policy if exists "Artists read their own payouts" on public.creator_payouts;
create policy "Artists read their own payouts" on public.creator_payouts
for select to authenticated using (
  exists (select 1 from public.artist_profiles ap
    where ap.id = creator_payouts.artist_id and ap.user_id = (select auth.uid()))
  or (select public.is_tmd_admin())
);

drop policy if exists "Artists read their own sponsorships" on public.creator_sponsorships;
create policy "Artists read their own sponsorships" on public.creator_sponsorships
for select to authenticated using (
  exists (select 1 from public.artist_profiles ap
    where ap.id = creator_sponsorships.artist_id and ap.user_id = (select auth.uid()))
  or (select public.is_tmd_admin())
);

-- No client-side inserts or updates are granted. A trusted server-side processor
-- using the Supabase service role must validate events, write statements, and
-- coordinate payment-provider transfers. Never expose the service-role key.
revoke all on public.creator_earning_events, public.creator_monthly_statements,
  public.creator_payouts, public.creator_sponsorships from anon, authenticated;
grant select on public.creator_earning_events, public.creator_monthly_statements,
  public.creator_payouts, public.creator_sponsorships to authenticated;
