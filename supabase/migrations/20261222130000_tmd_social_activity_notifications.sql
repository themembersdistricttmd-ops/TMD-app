-- Extend The Signal to cover social feed engagement.
alter table public.member_notifications
  add column if not exists post_id uuid references public.posts(id) on delete cascade;

alter table public.member_notifications
  drop constraint if exists member_notifications_type_check;

alter table public.member_notifications
  add constraint member_notifications_type_check
  check (type in ('new_follower', 'post_like', 'post_comment', 'post_repost'));

create index if not exists member_notifications_post_idx
  on public.member_notifications (post_id, created_at desc)
  where post_id is not null;

create or replace function public.notify_post_activity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  activity_post_id uuid;
  activity_actor_id uuid;
  activity_type text;
  post_author_id uuid;
begin
  if tg_table_name = 'post_likes' then
    activity_post_id := new.post_id;
    activity_actor_id := new.user_id;
    activity_type := 'post_like';
  elsif tg_table_name = 'post_comments' then
    activity_post_id := new.post_id;
    activity_actor_id := new.author_id;
    activity_type := 'post_comment';
  elsif tg_table_name = 'post_reposts' then
    activity_post_id := new.post_id;
    activity_actor_id := new.user_id;
    activity_type := 'post_repost';
  else
    raise exception 'Unsupported notification source table: %', tg_table_name;
  end if;

  select author_id into post_author_id
  from public.posts
  where id = activity_post_id;

  if post_author_id is not null and post_author_id is distinct from activity_actor_id then
    insert into public.member_notifications (recipient_id, actor_id, type, post_id)
    values (post_author_id, activity_actor_id, activity_type, activity_post_id);
  end if;

  return new;
end;
$$;

revoke all on function public.notify_post_activity() from public, anon, authenticated;

drop trigger if exists post_likes_notify_author on public.post_likes;
create trigger post_likes_notify_author
  after insert on public.post_likes
  for each row execute function public.notify_post_activity();

drop trigger if exists post_comments_notify_author on public.post_comments;
create trigger post_comments_notify_author
  after insert on public.post_comments
  for each row execute function public.notify_post_activity();

drop trigger if exists post_reposts_notify_author on public.post_reposts;
create trigger post_reposts_notify_author
  after insert on public.post_reposts
  for each row execute function public.notify_post_activity();

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'member_notifications'
  ) then
    alter publication supabase_realtime add table public.member_notifications;
  end if;
end
$$;
