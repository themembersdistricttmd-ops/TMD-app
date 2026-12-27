-- Reserve merch stock while a Square-hosted checkout is open, then commit or release it.
create table if not exists public.tmd_order_stock_reservations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.tmd_orders(id) on delete cascade,
  merch_item_id uuid not null references public.merch_items(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  status text not null default 'reserved' check (status in ('reserved','committed','released')),
  expires_at timestamptz not null default (now() + interval '30 minutes'),
  created_at timestamptz not null default now(),
  unique (order_id, merch_item_id)
);
alter table public.tmd_order_stock_reservations enable row level security;
create policy "TMD admins read stock reservations" on public.tmd_order_stock_reservations
for select to authenticated using ((select public.is_tmd_admin()));
revoke all on public.tmd_order_stock_reservations from anon, authenticated;
grant select on public.tmd_order_stock_reservations to authenticated;

create or replace function public.tmd_reserve_order_stock(p_order_id uuid, p_items jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare item record;
begin
  for item in
    select (value->>'id')::uuid as item_id, (value->>'quantity')::integer as qty
    from pg_catalog.jsonb_array_elements(p_items)
  loop
    if item.qty is null or item.qty < 1 then
      raise exception 'Invalid merch quantity.';
    end if;
    update public.merch_items
      set stock_quantity = stock_quantity - item.qty, updated_at = now()
      where id = item.item_id and status = 'published' and stock_quantity >= item.qty;
    if not found then
      raise exception 'Merch item is unavailable or has insufficient stock.';
    end if;
    insert into public.tmd_order_stock_reservations (order_id, merch_item_id, quantity)
      values (p_order_id, item.item_id, item.qty);
  end loop;
end;
$$;
revoke all on function public.tmd_reserve_order_stock(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.tmd_reserve_order_stock(uuid,jsonb) to service_role;

create or replace function public.tmd_release_order_stock(p_order_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare item record;
begin
  for item in
    select id, merch_item_id, quantity
    from public.tmd_order_stock_reservations
    where order_id = p_order_id and status = 'reserved'
  loop
    update public.merch_items set stock_quantity = stock_quantity + item.quantity, updated_at = now()
      where id = item.merch_item_id;
    update public.tmd_order_stock_reservations set status = 'released' where id = item.id;
  end loop;
end;
$$;
revoke all on function public.tmd_release_order_stock(uuid) from public, anon, authenticated;
grant execute on function public.tmd_release_order_stock(uuid) to service_role;

create or replace function public.tmd_commit_order_stock(p_order_id uuid)
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.tmd_order_stock_reservations set status = 'committed'
  where order_id = p_order_id and status = 'reserved';
$$;
revoke all on function public.tmd_commit_order_stock(uuid) from public, anon, authenticated;
grant execute on function public.tmd_commit_order_stock(uuid) to service_role;

create or replace function public.tmd_expire_order_stock_reservations()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare item record;
declare released_count integer := 0;
begin
  for item in
    select id, order_id, merch_item_id, quantity
    from public.tmd_order_stock_reservations
    where status = 'reserved' and expires_at <= now()
  loop
    update public.merch_items set stock_quantity = stock_quantity + item.quantity, updated_at = now()
      where id = item.merch_item_id;
    update public.tmd_order_stock_reservations set status = 'released' where id = item.id;
    update public.tmd_orders set status = 'cancelled', updated_at = now()
      where id = item.order_id and status = 'checkout_pending';
    released_count := released_count + 1;
  end loop;
  return released_count;
end;
$$;
revoke all on function public.tmd_expire_order_stock_reservations() from public, anon, authenticated;
grant execute on function public.tmd_expire_order_stock_reservations() to service_role;
