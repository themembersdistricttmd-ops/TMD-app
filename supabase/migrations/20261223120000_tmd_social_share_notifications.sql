-- Complete TMD social notifications, in-app sharing, Story shares, and moderation reports.
alter table public.member_notifications
  add column if not exists post_id uuid references public.posts(id) on delete cascade;

alter table public.member_notifications
  drop constraint if exists member_notifications_type_check;
alter table public.member_notifications
  add constraint member_notifications_type_check
  check (type in ('new_follower','post_like','post_comment','post_repost','post_share','content_report'));

create index if not exists member_notifications_post_idx
  on public.member_notifications(post_id, created_at desc)
  where post_id is not null;

alter table public.artist_stories
  add column if not exists shared_post_id uuid references public.posts(id) on delete set null;

create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  reason text not null check (reason in ('spam','harassment','hate','violence','copyright','other')),
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now()
);
create index if not exists content_reports_status_created_idx
  on public.content_reports(status, created_at desc);

alter table public.content_reports enable row level security;
drop policy if exists "Members submit content reports" on public.content_reports;
create policy "Members submit content reports" on public.content_reports
  for insert to authenticated with check (reporter_id = (select auth.uid()));
drop policy if exists "Members and admins view content reports" on public.content_reports;
create policy "Members and admins view content reports" on public.content_reports
  for select to authenticated using (reporter_id = (select auth.uid()) or public.is_tmd_admin());
drop policy if exists "Admins update content reports" on public.content_reports;
create policy "Admins update content reports" on public.content_reports
  for update to authenticated using (public.is_tmd_admin()) with check (public.is_tmd_admin());
grant insert, select on public.content_reports to authenticated;
grant update (status) on public.content_reports to authenticated;

create or replace function public.notify_post_activity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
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

  select author_id into post_author_id from public.posts where id = activity_post_id;
  if post_author_id is not null and post_author_id is distinct from activity_actor_id then
    insert into public.member_notifications(recipient_id, actor_id, type, post_id)
    values (post_author_id, activity_actor_id, activity_type, activity_post_id);
  end if;
  return new;
end;
$function$;
revoke all on function public.notify_post_activity() from public, anon, authenticated;

drop trigger if exists post_likes_notify_author on public.post_likes;
create trigger post_likes_notify_author after insert on public.post_likes
  for each row execute function public.notify_post_activity();
drop trigger if exists post_comments_notify_author on public.post_comments;
create trigger post_comments_notify_author after insert on public.post_comments
  for each row execute function public.notify_post_activity();
drop trigger if exists post_reposts_notify_author on public.post_reposts;
create trigger post_reposts_notify_author after insert on public.post_reposts
  for each row execute function public.notify_post_activity();

create or replace function public.tmd_record_post_share(p_post_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_author uuid;
  v_actor uuid := auth.uid();
begin
  if v_actor is null then raise exception 'Sign in to share a post.'; end if;
  select author_id into v_author from public.posts where id = p_post_id and status = 'published';
  if v_author is null then raise exception 'That post is no longer available.'; end if;
  if v_author <> v_actor then
    insert into public.member_notifications(recipient_id, actor_id, type, post_id)
    values (v_author, v_actor, 'post_share', p_post_id);
  end if;
end;
$function$;
revoke all on function public.tmd_record_post_share(uuid) from public, anon;
grant execute on function public.tmd_record_post_share(uuid) to authenticated;

create or replace function public.notify_admins_of_content_report()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
begin
  insert into public.member_notifications(recipient_id, actor_id, type, post_id)
  select admin.user_id, new.reporter_id, 'content_report', new.post_id
  from public.admin_users admin
  where admin.user_id <> new.reporter_id;
  return new;
end;
$function$;
revoke all on function public.notify_admins_of_content_report() from public, anon, authenticated;
drop trigger if exists content_reports_notify_admins on public.content_reports;
create trigger content_reports_notify_admins after insert on public.content_reports
  for each row execute function public.notify_admins_of_content_report();

do $publication$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.member_notifications;
    exception when duplicate_object then null; end;
  end if;
end;
$publication$;
