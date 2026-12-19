create table if not exists public.member_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'District Member',
  username text unique,
  bio text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint member_profiles_username_format check (
    username is null or username ~ '^[a-zA-Z0-9_]{3,24}$'
  )
);

create table if not exists public.member_follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  followed_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  constraint member_follows_no_self_follow check (follower_id <> followed_id)
);

create index if not exists member_follows_followed_id_idx
  on public.member_follows (followed_id);

alter table public.member_profiles enable row level security;
alter table public.member_follows enable row level security;

grant select, update on public.member_profiles to authenticated;
grant select, insert, delete on public.member_follows to authenticated;
grant select on public.announcements, public.events to authenticated;

drop policy if exists "Authenticated members can view member profiles" on public.member_profiles;
create policy "Authenticated members can view member profiles"
  on public.member_profiles for select to authenticated
  using (true);

drop policy if exists "Members can update their own profile" on public.member_profiles;
create policy "Members can update their own profile"
  on public.member_profiles for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Authenticated members can view follows" on public.member_follows;
create policy "Authenticated members can view follows"
  on public.member_follows for select to authenticated
  using (true);

drop policy if exists "Members can follow from their own account" on public.member_follows;
create policy "Members can follow from their own account"
  on public.member_follows for insert to authenticated
  with check ((select auth.uid()) = follower_id);

drop policy if exists "Members can unfollow from their own account" on public.member_follows;
create policy "Members can unfollow from their own account"
  on public.member_follows for delete to authenticated
  using ((select auth.uid()) = follower_id);

drop policy if exists "Authenticated members can view published announcements" on public.announcements;
create policy "Authenticated members can view published announcements"
  on public.announcements for select to authenticated
  using (published = true);

drop policy if exists "Authenticated members can view published events" on public.events;
create policy "Authenticated members can view published events"
  on public.events for select to authenticated
  using (status = 'published');

create or replace function public.handle_new_tmd_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_display_name text;
  v_username text;
begin
  v_display_name := coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), 'District Member');
  v_username := lower(nullif(btrim(new.raw_user_meta_data ->> 'username'), ''));

  if v_username !~ '^[a-z0-9_]{3,24}$' then
    v_username := null;
  end if;

  begin
    insert into public.member_profiles (user_id, display_name, username)
    values (new.id, v_display_name, v_username)
    on conflict (user_id) do nothing;
  exception when unique_violation then
    insert into public.member_profiles (user_id, display_name)
    values (new.id, v_display_name)
    on conflict (user_id) do nothing;
  end;

  return new;
end;
$$;

revoke all on function public.handle_new_tmd_member() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_create_tmd_member on auth.users;
create trigger on_auth_user_created_create_tmd_member
  after insert on auth.users
  for each row execute function public.handle_new_tmd_member();
