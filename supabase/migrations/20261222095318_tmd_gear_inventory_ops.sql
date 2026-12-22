-- TMD Gear: operational product catalog, drops, inventory and adjustment history.
-- Public users can only read published products. TMD admins control every write.

create table if not exists public.merch_items (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) > 0),
  description text not null default '',
  price numeric(10,2) check (price is null or price >= 0),
  image_url text,
  product_url text,
  sku text unique,
  drop_name text,
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  size_options text[] not null default '{}',
  color_options text[] not null default '{}',
  is_featured boolean not null default false,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists merch_items_status_created_idx on public.merch_items (status, created_at desc);
create index if not exists merch_items_drop_name_idx on public.merch_items (drop_name);
alter table public.merch_items enable row level security;

drop policy if exists "Published TMD gear is public" on public.merch_items;
create policy "Published TMD gear is public" on public.merch_items for select to anon, authenticated
  using (status = 'published' or (select public.is_tmd_admin()));
drop policy if exists "TMD admins manage gear" on public.merch_items;
create policy "TMD admins manage gear" on public.merch_items for all to authenticated
  using ((select public.is_tmd_admin())) with check ((select public.is_tmd_admin()));
grant select on public.merch_items to anon, authenticated;
grant insert, update, delete on public.merch_items to authenticated;

create table if not exists public.merch_inventory_events (
  id uuid primary key default gen_random_uuid(),
  merch_item_id uuid not null references public.merch_items(id) on delete cascade,
  change_quantity integer not null check (change_quantity <> 0),
  reason text not null check (length(btrim(reason)) between 2 and 200),
  changed_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);
create index if not exists merch_inventory_events_item_created_idx on public.merch_inventory_events (merch_item_id, created_at desc);
alter table public.merch_inventory_events enable row level security;

drop policy if exists "TMD admins read gear inventory history" on public.merch_inventory_events;
create policy "TMD admins read gear inventory history" on public.merch_inventory_events for select to authenticated
  using ((select public.is_tmd_admin()));
drop policy if exists "TMD admins write gear inventory history" on public.merch_inventory_events;
create policy "TMD admins write gear inventory history" on public.merch_inventory_events for insert to authenticated
  with check ((select public.is_tmd_admin()) and changed_by = (select auth.uid()));
grant select, insert on public.merch_inventory_events to authenticated;

create or replace function public.tmd_adjust_merch_stock(p_item_id uuid, p_delta integer, p_reason text)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_stock integer;
  v_new_stock integer;
begin
  if auth.uid() is null or not public.is_tmd_admin() then raise exception 'TMD admin access required'; end if;
  if p_delta is null or p_delta = 0 then raise exception 'Inventory adjustment must be non-zero'; end if;
  if p_reason is null or length(btrim(p_reason)) not between 2 and 200 then raise exception 'A reason between 2 and 200 characters is required'; end if;
  select stock_quantity into v_stock from public.merch_items where id = p_item_id for update;
  if not found then raise exception 'Gear item not found'; end if;
  v_new_stock := v_stock + p_delta;
  if v_new_stock < 0 then raise exception 'Inventory cannot become negative'; end if;
  update public.merch_items set stock_quantity = v_new_stock, updated_at = now() where id = p_item_id;
  insert into public.merch_inventory_events (merch_item_id, change_quantity, reason, changed_by)
    values (p_item_id, p_delta, btrim(p_reason), auth.uid());
  return v_new_stock;
end;
$$;
revoke all on function public.tmd_adjust_merch_stock(uuid, integer, text) from public, anon;
grant execute on function public.tmd_adjust_merch_stock(uuid, integer, text) to authenticated;
