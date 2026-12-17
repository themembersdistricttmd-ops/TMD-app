-- TMD District Feed categories.
-- Safe additive migration for deployments that already applied the initial social beta migration.

alter table public.posts
  add column if not exists category text not null default 'Community';

alter table public.posts
  drop constraint if exists posts_category_check;

alter table public.posts
  add constraint posts_category_check
  check (category in ('Community', 'Music', 'Fashion', 'Sports', 'Events', 'Business'));

create index if not exists posts_category_created_at_idx
  on public.posts (category, created_at desc)
  where status = 'published';
