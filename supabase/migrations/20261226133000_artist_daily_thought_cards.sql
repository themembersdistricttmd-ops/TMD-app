-- Dedicated Artist Thoughts cards, separate from feed posts.
create table if not exists public.artist_thoughts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists artist_thoughts_created_idx on public.artist_thoughts(created_at desc);
create index if not exists artist_thoughts_author_created_idx on public.artist_thoughts(author_id,created_at desc);
alter table public.artist_thoughts enable row level security;
drop policy if exists "Artist thoughts are public" on public.artist_thoughts;
create policy "Artist thoughts are public" on public.artist_thoughts
  for select to anon,authenticated using (true);
drop policy if exists "Active artists create their own thoughts" on public.artist_thoughts;
create policy "Active artists create their own thoughts" on public.artist_thoughts
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and exists (
      select 1 from public.artist_profiles ap
      where ap.user_id = (select auth.uid()) and ap.status = 'active'
    )
  );
drop policy if exists "Artists delete their own thoughts" on public.artist_thoughts;
create policy "Artists delete their own thoughts" on public.artist_thoughts
  for delete to authenticated
  using (
    author_id = (select auth.uid())
    and exists (
      select 1 from public.artist_profiles ap
      where ap.user_id = (select auth.uid()) and ap.status = 'active'
    )
  );
grant select on public.artist_thoughts to anon,authenticated;
grant insert,delete on public.artist_thoughts to authenticated;
