-- Square OAuth credentials are encrypted before they are stored in this table.
alter table public.tmd_monetization_settings
  add column if not exists square_access_token_encrypted text,
  add column if not exists square_refresh_token_encrypted text,
  add column if not exists square_token_expires_at timestamptz,
  add column if not exists square_merchant_id text,
  add column if not exists square_environment text not null default 'sandbox' check (square_environment in ('sandbox','production')),
  add column if not exists square_locations jsonb not null default '[]'::jsonb;
