-- Avoid overlapping SELECT policies while keeping public catalog visibility and owner writes.
drop policy if exists "TMD admins manage gear" on public.merch_items;
drop policy if exists "TMD admins insert gear" on public.merch_items;
drop policy if exists "TMD admins update gear" on public.merch_items;
drop policy if exists "TMD admins delete gear" on public.merch_items;

create policy "TMD admins insert gear"
  on public.merch_items for insert to authenticated
  with check ((select public.is_tmd_admin()));
create policy "TMD admins update gear"
  on public.merch_items for update to authenticated
  using ((select public.is_tmd_admin()))
  with check ((select public.is_tmd_admin()));
create policy "TMD admins delete gear"
  on public.merch_items for delete to authenticated
  using ((select public.is_tmd_admin()));
