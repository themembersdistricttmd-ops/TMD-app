create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists post_comments_post_created_idx
  on public.post_comments (post_id, created_at asc);
create index if not exists post_comments_author_idx
  on public.post_comments (author_id);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.post_comments'::regclass
      and conname = 'post_comments_body_length_check'
  ) then
    alter table public.post_comments
      add constraint post_comments_body_length_check
      check (char_length(btrim(body)) between 1 and 1000) not valid;
  end if;
end $$;

alter table public.post_comments enable row level security;

drop policy if exists "Members comment as themselves" on public.post_comments;
drop policy if exists "Members delete their own post comments" on public.post_comments;
drop policy if exists "Post comments are public" on public.post_comments;
drop policy if exists "Public can read comments on published posts" on public.post_comments;
drop policy if exists "Signed-in members can comment on published posts" on public.post_comments;
drop policy if exists "Authors can delete their comments or post owners can moderate" on public.post_comments;

create policy "Public can read comments on published posts"
  on public.post_comments for select to anon, authenticated
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_id
        and (p.status = 'published' or p.author_id = (select auth.uid()))
    )
  );

create policy "Signed-in members can comment on published posts"
  on public.post_comments for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and exists (
      select 1 from public.posts p
      where p.id = post_id and p.status = 'published'
    )
  );

create policy "Authors can delete their comments or post owners can moderate"
  on public.post_comments for delete to authenticated
  using (
    author_id = (select auth.uid())
    or exists (
      select 1 from public.posts p
      where p.id = post_id and p.author_id = (select auth.uid())
    )
  );

grant select on public.post_comments to anon, authenticated;
grant insert, delete on public.post_comments to authenticated;
