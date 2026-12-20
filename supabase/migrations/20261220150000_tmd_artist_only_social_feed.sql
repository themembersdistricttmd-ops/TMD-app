-- TMD artist-only social feed. Only approved artists can publish posts.
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  body text,
  media_url text,
  media_type text check (media_type is null or media_type in ('image','video')),
  status text not null default 'published' check (status in ('published','hidden')),
  created_at timestamptz not null default now(),
  constraint artist_posts_body_or_media_check check (
    (body is not null and char_length(trim(body)) between 1 and 2000) or media_url is not null
  )
);
create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id,user_id)
);
create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists artist_posts_author_created_idx on public.posts(author_id,created_at desc) where status='published';
create index if not exists artist_posts_created_idx on public.posts(created_at desc) where status='published';
create index if not exists artist_post_comments_idx on public.post_comments(post_id,created_at);
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_comments enable row level security;
drop policy if exists "Published artist posts are public" on public.posts;
create policy "Published artist posts are public" on public.posts for select to anon,authenticated using (status='published');
drop policy if exists "Only active artists publish posts" on public.posts;
create policy "Only active artists publish posts" on public.posts for insert to authenticated
with check (author_id=(select auth.uid()) and status='published' and exists (
  select 1 from public.artist_profiles ap where ap.user_id=(select auth.uid()) and ap.status='active'
));
drop policy if exists "Artists delete their own posts" on public.posts;
create policy "Artists delete their own posts" on public.posts for delete to authenticated
using (author_id=(select auth.uid()) and exists (
  select 1 from public.artist_profiles ap where ap.user_id=(select auth.uid()) and ap.status='active'
));
drop policy if exists "Post likes are public" on public.post_likes;
create policy "Post likes are public" on public.post_likes for select to anon,authenticated using (true);
drop policy if exists "Members like posts as themselves" on public.post_likes;
create policy "Members like posts as themselves" on public.post_likes for insert to authenticated with check (user_id=(select auth.uid()));
drop policy if exists "Members remove their own post likes" on public.post_likes;
create policy "Members remove their own post likes" on public.post_likes for delete to authenticated using (user_id=(select auth.uid()));
drop policy if exists "Post comments are public" on public.post_comments;
create policy "Post comments are public" on public.post_comments for select to anon,authenticated using (true);
drop policy if exists "Members comment as themselves" on public.post_comments;
create policy "Members comment as themselves" on public.post_comments for insert to authenticated with check (author_id=(select auth.uid()));
drop policy if exists "Members delete their own post comments" on public.post_comments;
create policy "Members delete their own post comments" on public.post_comments for delete to authenticated using (author_id=(select auth.uid()));
grant select on public.posts,public.post_likes,public.post_comments to anon,authenticated;
grant insert,delete on public.posts to authenticated;
grant select,insert,delete on public.post_likes to authenticated;
grant select,insert,delete on public.post_comments to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('tmd-artist-posts','tmd-artist-posts',true,104857600,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime','video/webm'])
on conflict(id) do update set public=true,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "TMD artist post media is public" on storage.objects;
create policy "TMD artist post media is public" on storage.objects for select to anon,authenticated using(bucket_id='tmd-artist-posts');
drop policy if exists "Active artists upload their own post media" on storage.objects;
create policy "Active artists upload their own post media" on storage.objects for insert to authenticated
with check(bucket_id='tmd-artist-posts' and (storage.foldername(name))[1]=(select auth.uid())::text and exists(
  select 1 from public.artist_profiles ap where ap.user_id=(select auth.uid()) and ap.status='active'
));
drop policy if exists "Active artists delete their own post media" on storage.objects;
create policy "Active artists delete their own post media" on storage.objects for delete to authenticated
using(bucket_id='tmd-artist-posts' and (storage.foldername(name))[1]=(select auth.uid())::text and exists(
  select 1 from public.artist_profiles ap where ap.user_id=(select auth.uid()) and ap.status='active'
));
