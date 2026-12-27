-- Add mention notifications for posts and comments across TMD.
alter table public.member_notifications
  drop constraint if exists member_notifications_type_check;

alter table public.member_notifications
  add constraint member_notifications_type_check
  check (type in (
    'new_follower', 'post_like', 'post_comment', 'post_repost',
    'thought_mention', 'post_mention', 'comment_mention'
  ));

create or replace function public.notify_tmd_text_mentions()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  mention_username text;
  mention_user_id uuid;
  content_body text;
  content_actor uuid;
  related_post_id uuid;
  notification_type text;
begin
  if tg_table_name = 'posts' then
    content_body := coalesce(new.body, '');
    content_actor := new.author_id;
    related_post_id := new.id;
    notification_type := 'post_mention';
  elsif tg_table_name = 'post_comments' then
    content_body := coalesce(new.body, '');
    content_actor := new.author_id;
    related_post_id := new.post_id;
    notification_type := 'comment_mention';
  else
    return new;
  end if;

  for mention_username in
    select distinct lower(matches.username)
    from regexp_matches(content_body, '@([A-Za-z0-9_]{3,24})', 'g') as matches(username)
  loop
    select user_id into mention_user_id
    from public.member_profiles
    where lower(username) = mention_username
    limit 1;

    if mention_user_id is not null and mention_user_id <> content_actor then
      insert into public.member_notifications (recipient_id, actor_id, type, post_id)
      values (mention_user_id, content_actor, notification_type, related_post_id)
      on conflict do nothing;
    end if;
  end loop;

  return new;
end;
$$;

revoke all on function public.notify_tmd_text_mentions() from public, anon, authenticated;

drop trigger if exists posts_notify_tmd_mentions on public.posts;
create trigger posts_notify_tmd_mentions
  after insert on public.posts
  for each row execute function public.notify_tmd_text_mentions();

drop trigger if exists post_comments_notify_tmd_mentions on public.post_comments;
create trigger post_comments_notify_tmd_mentions
  after insert on public.post_comments
  for each row execute function public.notify_tmd_text_mentions();
