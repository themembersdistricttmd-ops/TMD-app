-- TMD social beta: member identity, feed posts, stories, reactions, comments and follows.
-- Apply this migration in the Supabase SQL editor before enabling member publishing.

create table if not exists public.member_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text not null default 'District Member',
  avatar_url text,
  bio text not null default '',
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_member_profile()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare requested_name text; requested_username text;
begin
  requested_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1), 'District Member');
  requested_username := left(lower(regexp_replace(coalesce(nullif(new.raw_user_meta_data ->> 'username', ''), split_part(new.email, '@', 1)), '[^a-zA-Z0-9_]', '', 'g')), 17) || '_' || left(replace(new.id::text, '-', ''), 6);
  insert into public.member_profiles (user_id, username, display_name) values (new.id, requested_username, requested_name) on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_member_profile on auth.users;
create trigger on_auth_user_created_member_profile after insert on auth.users for each row execute procedure public.handle_new_member_profile();

insert into public.member_profiles (user_id, username, display_name)
select id, left(lower(regexp_replace(coalesce(split_part(email, '@', 1), 'member'), '[^a-zA-Z0-9_]', '', 'g')), 17) || '_' || left(replace(id::text, '-', ''), 6), coalesce(nullif(split_part(email, '@', 1), ''), 'District Member')
from auth.users on conflict (user_id) do nothing;

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(), author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000), media_url text,
  status text not null default 'published' check (status in ('published','hidden')), created_at timestamptz not null default now()
);
create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (post_id, user_id)
);
create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(), post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000), created_at timestamptz not null default now()
);
create table if not exists public.member_follows (
  follower_id uuid not null references auth.users(id) on delete cascade, followed_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (follower_id, followed_id), check (follower_id <> followed_id)
);
create table if not exists public.story_items (
  id uuid primary key default gen_random_uuid(), author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 280),
  expires_at timestamptz not null default (now() + interval '24 hours'), created_at timestamptz not null default now()
);

create index if not exists posts_created_at_idx on public.posts (created_at desc) where status = 'published';
create index if not exists post_comments_post_created_idx on public.post_comments (post_id, created_at);
create index if not exists story_items_expiry_idx on public.story_items (expires_at desc);

alter table public.member_profiles enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_comments enable row level security;
alter table public.member_follows enable row level security;
alter table public.story_items enable row level security;

drop policy if exists "Member profiles are publicly readable" on public.member_profiles;
create policy "Member profiles are publicly readable" on public.member_profiles for select to anon, authenticated using (true);
drop policy if exists "Members update their own profile" on public.member_profiles;
create policy "Members update their own profile" on public.member_profiles for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "Published posts are publicly readable" on public.posts;
create policy "Published posts are publicly readable" on public.posts for select to anon, authenticated using (status = 'published');
drop policy if exists "Members publish their own posts" on public.posts;
create policy "Members publish their own posts" on public.posts for insert to authenticated with check (author_id = (select auth.uid()) and status = 'published');
drop policy if exists "Members remove their own posts" on public.posts;
create policy "Members remove their own posts" on public.posts for delete to authenticated using (author_id = (select auth.uid()));

drop policy if exists "Likes are publicly readable" on public.post_likes;
create policy "Likes are publicly readable" on public.post_likes for select to anon, authenticated using (true);
drop policy if exists "Members like as themselves" on public.post_likes;
create policy "Members like as themselves" on public.post_likes for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "Members remove their own likes" on public.post_likes;
create policy "Members remove their own likes" on public.post_likes for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Comments are publicly readable" on public.post_comments;
create policy "Comments are publicly readable" on public.post_comments for select to anon, authenticated using (true);
drop policy if exists "Members comment as themselves" on public.post_comments;
create policy "Members comment as themselves" on public.post_comments for insert to authenticated with check (author_id = (select auth.uid()));
drop policy if exists "Members remove their own comments" on public.post_comments;
create policy "Members remove their own comments" on public.post_comments for delete to authenticated using (author_id = (select auth.uid()));

drop policy if exists "Follows are publicly readable" on public.member_follows;
create policy "Follows are publicly readable" on public.member_follows for select to anon, authenticated using (true);
drop policy if exists "Members follow from their own account" on public.member_follows;
create policy "Members follow from their own account" on public.member_follows for insert to authenticated with check (follower_id = (select auth.uid()));
drop policy if exists "Members unfollow from their own account" on public.member_follows;
create policy "Members unfollow from their own account" on public.member_follows for delete to authenticated using (follower_id = (select auth.uid()));

drop policy if exists "Active stories are publicly readable" on public.story_items;
create policy "Active stories are publicly readable" on public.story_items for select to anon, authenticated using (expires_at > now());
drop policy if exists "Members create their own stories" on public.story_items;
create policy "Members create their own stories" on public.story_items for insert to authenticated with check (author_id = (select auth.uid()) and expires_at <= now() + interval '24 hours' and expires_at > now());
drop policy if exists "Members delete their own stories" on public.story_items;
create policy "Members delete their own stories" on public.story_items for delete to authenticated using (author_id = (select auth.uid()));

grant select on public.member_profiles, public.posts, public.post_likes, public.post_comments, public.member_follows, public.story_items to anon, authenticated;
grant update on public.member_profiles to authenticated;
grant insert, delete on public.posts, public.post_likes, public.post_comments, public.member_follows, public.story_items to authenticated;
