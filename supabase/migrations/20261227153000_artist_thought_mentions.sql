-- Notify any TMD member whose username is mentioned in an Artist Thought.
alter table public.member_notifications
  add column if not exists thought_id uuid references public.artist_thoughts(id) on delete cascade;

alter table public.member_notifications
  drop constraint if exists member_notifications_type_check;

alter table public.member_notifications
  add constraint member_notifications_type_check
  check (type in ('new_follower', 'post_like', 'post_comment', 'post_repost', 'thought_mention'));

create index if not exists member_notifications_thought_idx
  on public.member_notifications (thought_id, created_at desc)
  where thought_id is not null;

create or replace function public.notify_artist_thought_mentions()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  mentioned_username text;
  mentioned_user_id uuid;
begin
  for mentioned_username in
    select distinct lower((match_parts)[1])
    from regexp_matches(coalesce(new.body, ''), '@([A-Za-z0-9_]{3,24})', 'g') as match_parts
  loop
    select user_id into mentioned_user_id
    from public.member_profiles
    where lower(username) = mentioned_username
    limit 1;

    if mentioned_user_id is not null and mentioned_user_id <> new.author_id then
      insert into public.member_notifications (recipient_id, actor_id, type, thought_id)
      values (mentioned_user_id, new.author_id, 'thought_mention', new.id)
      on conflict do nothing;
    end if;
  end loop;
  return new;
end;
$$;

revoke all on function public.notify_artist_thought_mentions() from public, anon, authenticated;

drop trigger if exists artist_thoughts_notify_mentions on public.artist_thoughts;
create trigger artist_thoughts_notify_mentions
  after insert on public.artist_thoughts
  for each row execute function public.notify_artist_thought_mentions();
