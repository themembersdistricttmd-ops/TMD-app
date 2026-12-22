-- Persist member reposts for the TMD home feed.
create table if not exists public.post_reposts (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists post_reposts_user_created_idx on public.post_reposts(user_id, created_at desc);
alter table public.post_reposts enable row level security;
drop policy if exists "Post reposts are public" on public.post_reposts;
create policy "Post reposts are public" on public.post_reposts for select to anon, authenticated using (true);
drop policy if exists "Members repost as themselves" on public.post_reposts;
create policy "Members repost as themselves" on public.post_reposts for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "Members remove their own reposts" on public.post_reposts;
create policy "Members remove their own reposts" on public.post_reposts for delete to authenticated using (user_id = (select auth.uid()));
grant select on public.post_reposts to anon, authenticated;
grant insert, delete on public.post_reposts to authenticated;
