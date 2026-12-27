create table if not exists public.tmd_content_mentions (
  content_type text not null check (content_type in ('post','story','thought')),
  content_id uuid not null,
  created_by uuid not null references auth.users(id) on delete cascade,
  mentioned_user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (content_type, content_id, mentioned_user_id)
);

create index if not exists tmd_content_mentions_member_idx
  on public.tmd_content_mentions (mentioned_user_id, created_at desc);

alter table public.tmd_content_mentions enable row level security;

drop policy if exists "TMD content mentions are publicly readable" on public.tmd_content_mentions;
create policy "TMD content mentions are publicly readable"
  on public.tmd_content_mentions for select to anon, authenticated using (true);

drop policy if exists "Authors create mentions on their own content" on public.tmd_content_mentions;
create policy "Authors create mentions on their own content"
  on public.tmd_content_mentions for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and (
      (content_type = 'post' and exists (
        select 1 from public.posts p where p.id = content_id and p.author_id = (select auth.uid())
      ))
      or (content_type = 'story' and exists (
        select 1 from public.artist_stories s where s.id = content_id and s.user_id = (select auth.uid())
      ))
      or (content_type = 'thought' and exists (
        select 1 from public.artist_thoughts t where t.id = content_id and t.author_id = (select auth.uid())
      ))
    )
  );

drop policy if exists "Authors remove mentions from their own content" on public.tmd_content_mentions;
create policy "Authors remove mentions from their own content"
  on public.tmd_content_mentions for delete to authenticated
  using (created_by = (select auth.uid()));

grant select on public.tmd_content_mentions to anon, authenticated;
grant insert, delete on public.tmd_content_mentions to authenticated;