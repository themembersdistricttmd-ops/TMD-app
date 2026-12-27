-- Complete payment webhook reconciliation, premium-content access, and ad-event records.
alter table public.tmd_payment_webhook_events
  add column if not exists payload jsonb not null default '{}'::jsonb;

create table if not exists public.tmd_payment_adjustments (
  id uuid primary key default gen_random_uuid(),
  provider_adjustment_id text not null unique,
  provider_payment_id text not null,
  order_id uuid references public.tmd_orders(id) on delete set null,
  adjustment_type text not null check (adjustment_type in ('refund','dispute')),
  amount_cents bigint not null default 0 check (amount_cents >= 0),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'pending' check (status in ('pending','completed','failed','resolved','lost')),
  occurred_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists tmd_payment_adjustments_payment_idx on public.tmd_payment_adjustments (provider_payment_id, status);

create table if not exists public.tmd_premium_content (
  id uuid primary key default gen_random_uuid(),
  content_type text not null check (content_type in ('music','episode')),
  content_id uuid not null,
  artist_id uuid references public.artist_profiles(id) on delete restrict,
  title text not null,
  price_cents integer not null check (price_cents > 0),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'draft' check (status in ('draft','published','paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (content_type, content_id)
);
create index if not exists tmd_premium_content_status_idx on public.tmd_premium_content (status, content_type);

create table if not exists public.tmd_premium_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  premium_content_id uuid not null references public.tmd_premium_content(id) on delete restrict,
  order_id uuid references public.tmd_orders(id) on delete set null,
  status text not null default 'active' check (status in ('active','refunded','revoked')),
  granted_at timestamptz not null default now(),
  unique (user_id, premium_content_id)
);

create table if not exists public.tmd_ad_events (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.tmd_ad_campaigns(id) on delete cascade,
  event_key text not null unique,
  event_type text not null check (event_type in ('impression','click')),
  viewer_user_id uuid references auth.users(id) on delete set null,
  session_id text,
  occurred_at timestamptz not null default now()
);
create index if not exists tmd_ad_events_campaign_idx on public.tmd_ad_events (campaign_id, occurred_at desc);

alter table public.tmd_payment_adjustments enable row level security;
alter table public.tmd_premium_content enable row level security;
alter table public.tmd_premium_entitlements enable row level security;
alter table public.tmd_ad_events enable row level security;

create policy "TMD admins read payment adjustments" on public.tmd_payment_adjustments
for select to authenticated using ((select public.is_tmd_admin()));
create policy "TMD admins read premium content" on public.tmd_premium_content
for select to authenticated using ((select public.is_tmd_admin()) or status = 'published');
create policy "Members read their own premium entitlements" on public.tmd_premium_entitlements
for select to authenticated using (user_id = (select auth.uid()) or (select public.is_tmd_admin()));
create policy "TMD admins read ad events" on public.tmd_ad_events
for select to authenticated using ((select public.is_tmd_admin()));

revoke all on public.tmd_payment_adjustments, public.tmd_premium_content, public.tmd_premium_entitlements, public.tmd_ad_events from anon, authenticated;
grant select on public.tmd_payment_adjustments, public.tmd_premium_content, public.tmd_premium_entitlements, public.tmd_ad_events to authenticated;
