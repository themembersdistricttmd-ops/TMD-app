-- TMD platform-wide monetization foundation.
-- All collection, allocation, and payout writes are server-only. Every revenue source
-- remains disabled until CEO settings, rights, provider, and qualification rules are complete.

create table if not exists public.tmd_monetization_settings (
  id boolean primary key default true check (id),
  monetization_status text not null default 'disabled' check (monetization_status in ('disabled','setup','test','live','suspended')),
  music_enabled boolean not null default false,
  series_enabled boolean not null default false,
  memberships_enabled boolean not null default false,
  advertising_enabled boolean not null default false,
  sponsorships_enabled boolean not null default false,
  premium_content_enabled boolean not null default false,
  merch_checkout_enabled boolean not null default false,
  membership_monthly_price_cents integer not null default 499 check (membership_monthly_price_cents >= 0),
  creator_share_percent numeric(5,2) check (creator_share_percent between 0 and 100),
  music_min_play_seconds integer check (music_min_play_seconds > 0),
  episode_min_watch_seconds integer check (episode_min_watch_seconds > 0),
  episode_min_watch_percent numeric(5,2) check (episode_min_watch_percent between 0 and 100),
  minimum_payout_cents integer check (minimum_payout_cents > 0),
  payout_schedule text check (payout_schedule in ('monthly','quarterly','manual')),
  square_connection_status text not null default 'not_connected' check (square_connection_status in ('not_connected','sandbox','connected','needs_attention')),
  square_location_id text,
  square_membership_plan_variation_id text,
  payout_provider_status text not null default 'not_configured' check (payout_provider_status in ('not_configured','testing','connected','needs_attention')),
  tax_onboarding_required boolean not null default true,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into public.tmd_monetization_settings (id) values (true) on conflict (id) do nothing;

create table if not exists public.tmd_content_rights (
  id uuid primary key default gen_random_uuid(),
  content_type text not null check (content_type in ('music','episode','premium_video')),
  content_id uuid not null,
  artist_id uuid references public.artist_profiles(id) on delete restrict,
  rights_status text not null default 'pending' check (rights_status in ('pending','approved','rejected','expired')),
  master_rights_confirmed boolean not null default false,
  publishing_rights_confirmed boolean not null default false,
  video_license_confirmed boolean not null default false,
  documentation_reference text,
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  expires_at timestamptz,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (content_type, content_id)
);
create index if not exists tmd_content_rights_status_idx on public.tmd_content_rights (rights_status, content_type);

create table if not exists public.tmd_playback_sessions (
  id uuid primary key default gen_random_uuid(),
  session_token_hash text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  content_type text not null check (content_type in ('music','episode')),
  content_id uuid not null,
  artist_id uuid references public.artist_profiles(id) on delete restrict,
  started_at timestamptz not null default now(),
  last_heartbeat_at timestamptz not null default now(),
  qualified_watch_seconds integer not null default 0 check (qualified_watch_seconds >= 0),
  heartbeat_count integer not null default 0 check (heartbeat_count >= 0),
  status text not null default 'active' check (status in ('active','qualified','rejected','expired','completed')),
  qualified_at timestamptz,
  earning_event_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists tmd_playback_sessions_content_idx on public.tmd_playback_sessions (content_type, content_id, started_at desc);
create index if not exists tmd_playback_sessions_user_idx on public.tmd_playback_sessions (user_id, started_at desc);

create table if not exists public.tmd_revenue_transactions (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('square','ad_network','manual','other')),
  provider_event_id text not null,
  provider_payment_id text,
  source text not null check (source in ('music_streaming_pool','series_streaming_pool','membership','advertising','sponsorship','premium_content','merch','other')),
  order_id uuid,
  gross_cents bigint not null default 0 check (gross_cents >= 0),
  tax_cents bigint not null default 0 check (tax_cents >= 0),
  processing_fee_cents bigint not null default 0 check (processing_fee_cents >= 0),
  refund_cents bigint not null default 0 check (refund_cents >= 0),
  net_cents bigint not null default 0 check (net_cents >= 0),
  creator_pool_cents bigint not null default 0 check (creator_pool_cents >= 0),
  platform_revenue_cents bigint not null default 0 check (platform_revenue_cents >= 0),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'pending' check (status in ('pending','settled','partially_refunded','refunded','disputed','reversed','failed')),
  occurred_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (provider, provider_event_id)
);
create index if not exists tmd_revenue_transactions_source_idx on public.tmd_revenue_transactions (source, occurred_at desc);
create index if not exists tmd_revenue_transactions_status_idx on public.tmd_revenue_transactions (status, occurred_at desc);

create table if not exists public.tmd_revenue_allocations (
  id uuid primary key default gen_random_uuid(),
  revenue_transaction_id uuid not null references public.tmd_revenue_transactions(id) on delete restrict,
  artist_id uuid not null references public.artist_profiles(id) on delete restrict,
  content_type text not null check (content_type in ('music','episode','sponsorship','premium_content')),
  content_id uuid,
  allocation_period_start date,
  gross_basis_cents bigint not null default 0 check (gross_basis_cents >= 0),
  creator_share_cents bigint not null default 0 check (creator_share_cents >= 0),
  platform_share_cents bigint not null default 0 check (platform_share_cents >= 0),
  status text not null default 'pending' check (status in ('pending','approved','reversed')),
  created_at timestamptz not null default now(),
  unique (revenue_transaction_id, artist_id, content_type, content_id)
);
create index if not exists tmd_revenue_allocations_artist_idx on public.tmd_revenue_allocations (artist_id, created_at desc);

create table if not exists public.tmd_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  order_type text not null check (order_type in ('merch','premium_content','membership')),
  status text not null default 'created' check (status in ('created','checkout_pending','paid','fulfilled','cancelled','refunded','partially_refunded','failed')),
  provider text not null default 'square' check (provider in ('square','manual','other')),
  provider_order_id text unique,
  provider_payment_id text unique,
  checkout_url text,
  subtotal_cents bigint not null default 0 check (subtotal_cents >= 0),
  tax_cents bigint not null default 0 check (tax_cents >= 0),
  total_cents bigint not null default 0 check (total_cents >= 0),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  item_snapshot jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists tmd_orders_user_idx on public.tmd_orders (user_id, created_at desc);
create index if not exists tmd_orders_status_idx on public.tmd_orders (status, created_at desc);

create table if not exists public.tmd_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tier text not null default 'district' check (tier in ('district')),
  status text not null default 'pending' check (status in ('pending','active','past_due','cancelled','expired')),
  provider text not null default 'square' check (provider in ('square','apple','manual','other')),
  provider_customer_id text,
  provider_subscription_id text unique,
  provider_order_id text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tmd_memberships_user_idx on public.tmd_memberships (user_id, status);

create table if not exists public.tmd_payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('square','apple','other')),
  provider_event_id text not null,
  event_type text not null,
  payload_sha256 text not null,
  processing_status text not null default 'received' check (processing_status in ('received','processed','ignored','failed')),
  error_message text,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  unique (provider, provider_event_id)
);

create table if not exists public.tmd_creator_payout_profiles (
  artist_id uuid primary key references public.artist_profiles(id) on delete cascade,
  provider text,
  provider_account_reference text,
  onboarding_status text not null default 'not_started' check (onboarding_status in ('not_started','pending','verified','restricted','rejected')),
  tax_status text not null default 'not_started' check (tax_status in ('not_started','pending','verified','needs_update')),
  updated_at timestamptz not null default now()
);

create table if not exists public.tmd_ad_campaigns (
  id uuid primary key default gen_random_uuid(),
  advertiser_name text not null,
  campaign_name text not null,
  placement text not null check (placement in ('feed','music','series','explore','closet')),
  status text not null default 'draft' check (status in ('draft','pending_approval','active','paused','completed','cancelled')),
  budget_cents bigint not null default 0 check (budget_cents >= 0),
  spent_cents bigint not null default 0 check (spent_cents >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  creative_reference text,
  destination_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at >= starts_at)
);

create table if not exists public.tmd_monetization_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text,
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);
create index if not exists tmd_monetization_audit_created_idx on public.tmd_monetization_audit_log (created_at desc);

alter table public.creator_earning_events
  add column if not exists revenue_transaction_id uuid references public.tmd_revenue_transactions(id) on delete set null,
  add column if not exists playback_session_id uuid references public.tmd_playback_sessions(id) on delete set null;

alter table public.creator_monthly_statements
  add column if not exists advertising_earnings_cents bigint not null default 0,
  add column if not exists premium_content_earnings_cents bigint not null default 0,
  add column if not exists merchandise_earnings_cents bigint not null default 0;

alter table public.creator_earning_events
  drop constraint if exists creator_earning_events_event_type_check;
alter table public.creator_earning_events
  add constraint creator_earning_events_event_type_check
  check (event_type in ('music_stream','episode_view','sponsorship','advertising','premium_content'));

alter table public.tmd_playback_sessions
  add constraint tmd_playback_sessions_earning_event_id_fkey
  foreign key (earning_event_id) references public.creator_earning_events(id) on delete set null;

alter table public.tmd_monetization_settings enable row level security;
alter table public.tmd_content_rights enable row level security;
alter table public.tmd_playback_sessions enable row level security;
alter table public.tmd_revenue_transactions enable row level security;
alter table public.tmd_revenue_allocations enable row level security;
alter table public.tmd_orders enable row level security;
alter table public.tmd_memberships enable row level security;
alter table public.tmd_payment_webhook_events enable row level security;
alter table public.tmd_creator_payout_profiles enable row level security;
alter table public.tmd_ad_campaigns enable row level security;
alter table public.tmd_monetization_audit_log enable row level security;

create policy "TMD admins read monetization settings" on public.tmd_monetization_settings
for select to authenticated using ((select public.is_tmd_admin()));
create policy "TMD admins read content rights" on public.tmd_content_rights
for select to authenticated using ((select public.is_tmd_admin()));
create policy "TMD admins read playback sessions" on public.tmd_playback_sessions
for select to authenticated using ((select public.is_tmd_admin()));
create policy "TMD admins read revenue transactions" on public.tmd_revenue_transactions
for select to authenticated using ((select public.is_tmd_admin()));
create policy "TMD admins read revenue allocations" on public.tmd_revenue_allocations
for select to authenticated using ((select public.is_tmd_admin()));
create policy "Creators read their own revenue allocations" on public.tmd_revenue_allocations
for select to authenticated using (
  exists (select 1 from public.artist_profiles ap where ap.id = tmd_revenue_allocations.artist_id and ap.user_id = (select auth.uid()))
);
create policy "Members read their own TMD orders" on public.tmd_orders
for select to authenticated using (user_id = (select auth.uid()) or (select public.is_tmd_admin()));
create policy "Members read their own TMD memberships" on public.tmd_memberships
for select to authenticated using (user_id = (select auth.uid()) or (select public.is_tmd_admin()));
create policy "TMD admins read payment webhook events" on public.tmd_payment_webhook_events
for select to authenticated using ((select public.is_tmd_admin()));
create policy "TMD admins and owners read payout onboarding status" on public.tmd_creator_payout_profiles
for select to authenticated using (
  (select public.is_tmd_admin())
  or exists (select 1 from public.artist_profiles ap where ap.id = tmd_creator_payout_profiles.artist_id and ap.user_id = (select auth.uid()))
);
create policy "TMD admins read ad campaigns" on public.tmd_ad_campaigns
for select to authenticated using ((select public.is_tmd_admin()));
create policy "TMD admins read monetization audit log" on public.tmd_monetization_audit_log
for select to authenticated using ((select public.is_tmd_admin()));

-- Client roles are read-only for member/creator-owned reporting. All writes must use
-- trusted server routes and provider-verified webhook processing.
revoke all on public.tmd_monetization_settings, public.tmd_content_rights, public.tmd_playback_sessions,
  public.tmd_revenue_transactions, public.tmd_revenue_allocations, public.tmd_orders,
  public.tmd_memberships, public.tmd_payment_webhook_events, public.tmd_creator_payout_profiles,
  public.tmd_ad_campaigns, public.tmd_monetization_audit_log from anon, authenticated;
grant select on public.tmd_monetization_settings, public.tmd_content_rights, public.tmd_playback_sessions,
  public.tmd_revenue_transactions, public.tmd_revenue_allocations, public.tmd_orders,
  public.tmd_memberships, public.tmd_payment_webhook_events, public.tmd_creator_payout_profiles,
  public.tmd_ad_campaigns, public.tmd_monetization_audit_log to authenticated;
grant select on public.creator_earning_events, public.creator_monthly_statements, public.creator_payouts,
  public.creator_sponsorships to authenticated;
