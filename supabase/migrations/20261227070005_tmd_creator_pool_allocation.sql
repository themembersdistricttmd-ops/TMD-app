-- Allocate real, settled streaming-pool revenue to approved, rights-cleared playback events.
-- This never creates revenue: the referenced pool transaction must already be settled.
create or replace function public.tmd_allocate_creator_pool(
  p_revenue_transaction_id uuid,
  p_period_start date,
  p_period_end date
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_tx public.tmd_revenue_transactions%rowtype;
  v_share numeric(5,2);
  v_pool bigint;
  v_total_quantity bigint;
  v_event_count integer;
begin
  if p_period_start is null or p_period_end is null or p_period_end < p_period_start then
    raise exception 'Choose a valid allocation period.' using errcode = '22023';
  end if;

  select * into v_tx
  from public.tmd_revenue_transactions
  where id = p_revenue_transaction_id
  for update;

  if not found then
    raise exception 'Revenue transaction not found.' using errcode = 'P0002';
  end if;
  if v_tx.status <> 'settled' or v_tx.net_cents <= 0 then
    raise exception 'Only settled transactions with positive net revenue can be allocated.' using errcode = '23514';
  end if;
  if v_tx.source not in ('music_streaming_pool','series_streaming_pool') then
    raise exception 'This transaction is not a music or series streaming pool.' using errcode = '23514';
  end if;
  if exists (
    select 1 from public.tmd_revenue_allocations
    where revenue_transaction_id = p_revenue_transaction_id
  ) then
    raise exception 'This revenue pool has already been allocated.' using errcode = '23505';
  end if;

  select creator_share_percent into v_share
  from public.tmd_monetization_settings
  where id = true;
  if v_share is null then
    raise exception 'The CEO must set the creator share before allocating a pool.' using errcode = '23514';
  end if;

  with eligible as (
    select e.id, e.artist_id, e.event_type, e.quantity,
      coalesce(e.submission_id, ps.content_id) as content_id
    from public.creator_earning_events e
    left join public.tmd_playback_sessions ps on ps.id = e.playback_session_id
    where e.status = 'approved'
      and e.revenue_transaction_id is null
      and e.occurred_at >= p_period_start::timestamptz
      and e.occurred_at < (p_period_end + 1)::timestamptz
      and (
        (v_tx.source = 'music_streaming_pool' and e.event_type = 'music_stream')
        or (v_tx.source = 'series_streaming_pool' and e.event_type = 'episode_view')
      )
      and coalesce(e.submission_id, ps.content_id) is not null
      and exists (
        select 1 from public.tmd_content_rights r
        where r.content_type = case when e.event_type = 'music_stream' then 'music' else 'episode' end
          and r.content_id = coalesce(e.submission_id, ps.content_id)
          and r.artist_id = e.artist_id
          and r.rights_status = 'approved'
          and (r.expires_at is null or r.expires_at > now())
      )
  )
  select coalesce(sum(quantity), 0), count(*) into v_total_quantity, v_event_count
  from eligible;

  if v_total_quantity <= 0 or v_event_count <= 0 then
    raise exception 'No approved, rights-cleared playback events exist in this period.' using errcode = 'P0002';
  end if;

  v_pool := round(v_tx.net_cents * v_share / 100.0)::bigint;

  with eligible as (
    select e.id, e.artist_id, e.event_type, e.quantity,
      coalesce(e.submission_id, ps.content_id) as content_id
    from public.creator_earning_events e
    left join public.tmd_playback_sessions ps on ps.id = e.playback_session_id
    where e.status = 'approved'
      and e.revenue_transaction_id is null
      and e.occurred_at >= p_period_start::timestamptz
      and e.occurred_at < (p_period_end + 1)::timestamptz
      and (
        (v_tx.source = 'music_streaming_pool' and e.event_type = 'music_stream')
        or (v_tx.source = 'series_streaming_pool' and e.event_type = 'episode_view')
      )
      and coalesce(e.submission_id, ps.content_id) is not null
      and exists (
        select 1 from public.tmd_content_rights r
        where r.content_type = case when e.event_type = 'music_stream' then 'music' else 'episode' end
          and r.content_id = coalesce(e.submission_id, ps.content_id)
          and r.artist_id = e.artist_id
          and r.rights_status = 'approved'
          and (r.expires_at is null or r.expires_at > now())
      )
  ),
  weighted as (
    select e.*,
      floor(v_tx.net_cents::numeric * e.quantity / v_total_quantity)::bigint as gross_base,
      floor(v_pool::numeric * e.quantity / v_total_quantity)::bigint as creator_base,
      row_number() over (order by e.id) as rn,
      sum(floor(v_tx.net_cents::numeric * e.quantity / v_total_quantity)::bigint) over () as gross_base_sum,
      sum(floor(v_pool::numeric * e.quantity / v_total_quantity)::bigint) over () as creator_base_sum
    from eligible e
  ),
  updated as (
    update public.creator_earning_events e
    set gross_revenue_cents = w.gross_base + case when w.rn <= v_tx.net_cents - w.gross_base_sum then 1 else 0 end,
        creator_earning_cents = w.creator_base + case when w.rn <= v_pool - w.creator_base_sum then 1 else 0 end,
        revenue_transaction_id = p_revenue_transaction_id
    from weighted w
    where e.id = w.id
    returning e.artist_id, e.event_type, e.gross_revenue_cents, e.creator_earning_cents, w.content_id
  )
  insert into public.tmd_revenue_allocations (
    revenue_transaction_id, artist_id, content_type, content_id, allocation_period_start,
    gross_basis_cents, creator_share_cents, platform_share_cents, status
  )
  select p_revenue_transaction_id, artist_id,
    case when event_type = 'music_stream' then 'music' else 'episode' end,
    content_id, p_period_start,
    sum(gross_revenue_cents), sum(creator_earning_cents),
    sum(gross_revenue_cents - creator_earning_cents), 'approved'
  from updated
  group by artist_id, event_type, content_id;

  update public.tmd_revenue_transactions
  set creator_pool_cents = v_pool,
      platform_revenue_cents = v_tx.net_cents - v_pool
  where id = p_revenue_transaction_id;

  return jsonb_build_object(
    'revenue_transaction_id', p_revenue_transaction_id,
    'eligible_events', v_event_count,
    'eligible_quantity', v_total_quantity,
    'net_revenue_cents', v_tx.net_cents,
    'creator_pool_cents', v_pool,
    'platform_revenue_cents', v_tx.net_cents - v_pool,
    'creator_share_percent', v_share
  );
end;
$$;

revoke all on function public.tmd_allocate_creator_pool(uuid,date,date) from public, anon, authenticated;
grant execute on function public.tmd_allocate_creator_pool(uuid,date,date) to service_role;
