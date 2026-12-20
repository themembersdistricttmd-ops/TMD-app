create table if not exists public.member_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  type text not null check (type in ('new_follower')),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists member_notifications_recipient_created_idx on public.member_notifications (recipient_id, created_at desc);
create index if not exists member_notifications_unread_idx on public.member_notifications (recipient_id, created_at desc) where read_at is null;
alter table public.member_notifications enable row level security;
drop policy if exists "Members can view their own notifications" on public.member_notifications;
create policy "Members can view their own notifications" on public.member_notifications for select to authenticated using ((select auth.uid()) = recipient_id);
drop policy if exists "Members can mark their own notifications read" on public.member_notifications;
create policy "Members can mark their own notifications read" on public.member_notifications for update to authenticated using ((select auth.uid()) = recipient_id) with check ((select auth.uid()) = recipient_id);
grant select, update on public.member_notifications to authenticated;
revoke insert, delete on public.member_notifications from authenticated;
create or replace function public.notify_member_of_new_follower()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.follower_id is distinct from new.followed_id then
    insert into public.member_notifications (recipient_id, actor_id, type) values (new.followed_id, new.follower_id, 'new_follower');
  end if;
  return new;
end;
$$;
drop trigger if exists member_follows_notify_recipient on public.member_follows;
create trigger member_follows_notify_recipient after insert on public.member_follows for each row execute function public.notify_member_of_new_follower();
