-- TMD member-to-member direct messages with participant-scoped access.
create table if not exists public.tmd_dm_conversations (
  id uuid primary key default gen_random_uuid(),
  user_one uuid not null references auth.users(id) on delete cascade,
  user_two uuid not null references auth.users(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  constraint tmd_dm_distinct_users check (user_one <> user_two)
);
create unique index if not exists tmd_dm_unique_direct_pair
  on public.tmd_dm_conversations (least(user_one, user_two), greatest(user_one, user_two));
create index if not exists tmd_dm_conversations_last_message_idx
  on public.tmd_dm_conversations(last_message_at desc nulls last);

create table if not exists public.tmd_dm_members (
  conversation_id uuid not null references public.tmd_dm_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  accepted_at timestamptz,
  last_read_at timestamptz,
  archived_at timestamptz,
  muted_until timestamptz,
  pinned_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index if not exists tmd_dm_members_user_idx on public.tmd_dm_members(user_id, archived_at);

create table if not exists public.tmd_dm_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.tmd_dm_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null default '',
  media_path text,
  media_type text check (media_type is null or media_type in ('image','video')),
  reply_to uuid references public.tmd_dm_messages(id) on delete set null,
  read_at timestamptz,
  edited_at timestamptz,
  created_at timestamptz not null default now(),
  constraint tmd_dm_message_content check (length(btrim(body)) > 0 or media_path is not null),
  constraint tmd_dm_message_body_length check (length(body) <= 4000)
);
create index if not exists tmd_dm_messages_conversation_created_idx
  on public.tmd_dm_messages(conversation_id, created_at desc);

create table if not exists public.tmd_dm_reactions (
  message_id uuid not null references public.tmd_dm_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reaction text not null check (length(reaction) between 1 and 16),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, reaction)
);

create table if not exists public.tmd_dm_blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint tmd_dm_no_self_block check (blocker_id <> blocked_id)
);

create table if not exists public.tmd_dm_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  allow_messages_from text not null default 'everyone'
    check (allow_messages_from in ('everyone','followers','nobody')),
  updated_at timestamptz not null default now()
);

alter table public.tmd_dm_conversations enable row level security;
alter table public.tmd_dm_members enable row level security;
alter table public.tmd_dm_messages enable row level security;
alter table public.tmd_dm_reactions enable row level security;
alter table public.tmd_dm_blocks enable row level security;
alter table public.tmd_dm_settings enable row level security;

drop policy if exists "DM participants read conversations" on public.tmd_dm_conversations;
create policy "DM participants read conversations" on public.tmd_dm_conversations
  for select to authenticated using (user_one = (select auth.uid()) or user_two = (select auth.uid()));

create or replace function public.tmd_dm_pair_is_blocked(p_other_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1 from public.tmd_dm_blocks b
    where (b.blocker_id = auth.uid() and b.blocked_id = p_other_user)
       or (b.blocker_id = p_other_user and b.blocked_id = auth.uid())
  );
$function$;
revoke all on function public.tmd_dm_pair_is_blocked(uuid) from public;
grant execute on function public.tmd_dm_pair_is_blocked(uuid) to authenticated;

create or replace function public.tmd_dm_is_participant(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1 from public.tmd_dm_conversations c
    where c.id = p_conversation_id
      and (c.user_one = auth.uid() or c.user_two = auth.uid())
  );
$function$;

create or replace function public.tmd_dm_can_send(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.tmd_dm_conversations c
    join public.tmd_dm_members mine on mine.conversation_id = c.id and mine.user_id = auth.uid()
    join public.tmd_dm_members other on other.conversation_id = c.id and other.user_id <> auth.uid()
    where c.id = p_conversation_id
      and mine.accepted_at is not null
      and (other.accepted_at is not null or not exists (
        select 1 from public.tmd_dm_messages prior where prior.conversation_id = c.id
      ))
      and not public.tmd_dm_pair_is_blocked(other.user_id)
  );
$function$;

revoke all on function public.tmd_dm_is_participant(uuid) from public;
revoke all on function public.tmd_dm_can_send(uuid) from public;
grant execute on function public.tmd_dm_is_participant(uuid) to authenticated;
grant execute on function public.tmd_dm_can_send(uuid) to authenticated;

drop policy if exists "DM participants read member state" on public.tmd_dm_members;
create policy "DM participants read member state" on public.tmd_dm_members
  for select to authenticated using (public.tmd_dm_is_participant(conversation_id));
drop policy if exists "Members update their own DM state" on public.tmd_dm_members;
create policy "Members update their own DM state" on public.tmd_dm_members
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "DM participants read messages" on public.tmd_dm_messages;
create policy "DM participants read messages" on public.tmd_dm_messages
  for select to authenticated using (public.tmd_dm_is_participant(conversation_id));
drop policy if exists "Accepted DM members send messages" on public.tmd_dm_messages;
create policy "Accepted DM members send messages" on public.tmd_dm_messages
  for insert to authenticated with check (
    sender_id = (select auth.uid()) and public.tmd_dm_can_send(conversation_id)
  );

drop policy if exists "DM participants read reactions" on public.tmd_dm_reactions;
create policy "DM participants read reactions" on public.tmd_dm_reactions
  for select to authenticated using (
    exists (select 1 from public.tmd_dm_messages m
      where m.id = message_id and public.tmd_dm_is_participant(m.conversation_id))
  );
drop policy if exists "Members react to DM messages" on public.tmd_dm_reactions;
create policy "Members react to DM messages" on public.tmd_dm_reactions
  for insert to authenticated with check (
    user_id = (select auth.uid()) and exists (
      select 1 from public.tmd_dm_messages m
      where m.id = message_id and public.tmd_dm_is_participant(m.conversation_id)
    )
  );
drop policy if exists "Members remove their DM reactions" on public.tmd_dm_reactions;
create policy "Members remove their DM reactions" on public.tmd_dm_reactions
  for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Members read their DM blocks" on public.tmd_dm_blocks;
create policy "Members read their DM blocks" on public.tmd_dm_blocks
  for select to authenticated using (blocker_id = (select auth.uid()));
drop policy if exists "Members create their DM blocks" on public.tmd_dm_blocks;
create policy "Members create their DM blocks" on public.tmd_dm_blocks
  for insert to authenticated with check (blocker_id = (select auth.uid()));
drop policy if exists "Members remove their DM blocks" on public.tmd_dm_blocks;
create policy "Members remove their DM blocks" on public.tmd_dm_blocks
  for delete to authenticated using (blocker_id = (select auth.uid()));

drop policy if exists "Members read their DM settings" on public.tmd_dm_settings;
create policy "Members read their DM settings" on public.tmd_dm_settings
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "Members manage their DM settings" on public.tmd_dm_settings;
create policy "Members manage their DM settings" on public.tmd_dm_settings
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "DM participants update conversation activity" on public.tmd_dm_conversations;
create policy "DM participants update conversation activity" on public.tmd_dm_conversations
  for update to authenticated using (user_one = (select auth.uid()) or user_two = (select auth.uid()))
  with check (user_one = (select auth.uid()) or user_two = (select auth.uid()));

grant select, update (last_message_at) on public.tmd_dm_conversations to authenticated;
grant select on public.tmd_dm_conversations, public.tmd_dm_members, public.tmd_dm_messages, public.tmd_dm_reactions to authenticated;
grant insert on public.tmd_dm_messages to authenticated;
grant update (accepted_at, last_read_at, archived_at, muted_until, pinned_at) on public.tmd_dm_members to authenticated;
grant insert, select, delete on public.tmd_dm_reactions to authenticated;
grant select, insert, delete on public.tmd_dm_blocks to authenticated;
grant select, insert, update on public.tmd_dm_settings to authenticated;

create or replace function public.tmd_start_direct_message(p_other_user uuid, p_initial_message text default '')
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_me uuid := auth.uid();
  v_one uuid;
  v_two uuid;
  v_conversation_id uuid;
  v_allow text;
  v_existing_count integer;
  v_other_accepted timestamptz;
  v_body text := coalesce(btrim(p_initial_message), '');
begin
  if v_me is null then raise exception 'Sign in to send a message.'; end if;
  if p_other_user is null or p_other_user = v_me then raise exception 'Choose another TMD member.'; end if;
  if not exists (select 1 from public.member_profiles p where p.user_id = p_other_user) then
    raise exception 'That TMD member could not be found.';
  end if;
  if exists (select 1 from public.tmd_dm_blocks b
    where (b.blocker_id = p_other_user and b.blocked_id = v_me)
       or (b.blocker_id = v_me and b.blocked_id = p_other_user)) then
    raise exception 'This member is unavailable for messages.';
  end if;
  select s.allow_messages_from into v_allow
  from public.tmd_dm_settings s where s.user_id = p_other_user;
  if coalesce(v_allow, 'everyone') = 'nobody' then
    raise exception 'This member is not accepting new messages.';
  elsif coalesce(v_allow, 'everyone') = 'followers'
    and not exists (select 1 from public.member_follows f where f.follower_id = v_me and f.followed_id = p_other_user) then
    raise exception 'This member only accepts messages from people they follow.';
  end if;

  v_one := least(v_me, p_other_user);
  v_two := greatest(v_me, p_other_user);
  insert into public.tmd_dm_conversations(user_one, user_two, created_by)
  values (v_one, v_two, v_me)
  on conflict do nothing;

  select c.id into v_conversation_id
  from public.tmd_dm_conversations c
  where c.user_one = v_one and c.user_two = v_two
     or c.user_one = v_two and c.user_two = v_one
  limit 1;

  insert into public.tmd_dm_members(conversation_id, user_id, accepted_at)
  values (v_conversation_id, v_me, now()), (v_conversation_id, p_other_user, null)
  on conflict (conversation_id, user_id) do nothing;

  if v_body <> '' then
    select m.accepted_at into v_other_accepted from public.tmd_dm_members m
      where m.conversation_id = v_conversation_id and m.user_id = p_other_user;
    select count(*) into v_existing_count from public.tmd_dm_messages m where m.conversation_id = v_conversation_id;
    if v_other_accepted is null and v_existing_count > 0 then
      raise exception 'This message request is waiting for a reply.';
    end if;
    if length(v_body) > 4000 then raise exception 'Messages must be 4,000 characters or fewer.'; end if;
    insert into public.tmd_dm_messages(conversation_id, sender_id, body)
      values (v_conversation_id, v_me, v_body);
    update public.tmd_dm_conversations set last_message_at = now() where id = v_conversation_id;
  end if;
  return v_conversation_id;
end;
$function$;

create or replace function public.tmd_accept_direct_message(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null then raise exception 'Sign in to accept this request.'; end if;
  update public.tmd_dm_members m set accepted_at = now()
  where m.conversation_id = p_conversation_id and m.user_id = auth.uid()
    and exists (select 1 from public.tmd_dm_conversations c
      where c.id = p_conversation_id and (c.user_one = auth.uid() or c.user_two = auth.uid()));
  if not found then raise exception 'Message request not found.'; end if;
end;
$function$;

create or replace function public.tmd_mark_direct_messages_read(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null then raise exception 'Sign in to update read receipts.'; end if;
  if not exists (select 1 from public.tmd_dm_members m where m.conversation_id = p_conversation_id and m.user_id = auth.uid()) then
    raise exception 'Conversation not found.';
  end if;
  update public.tmd_dm_messages set read_at = now()
  where conversation_id = p_conversation_id and sender_id <> auth.uid() and read_at is null;
  update public.tmd_dm_members set last_read_at = now()
  where conversation_id = p_conversation_id and user_id = auth.uid();
end;
$function$;

revoke all on function public.tmd_start_direct_message(uuid, text) from public;
revoke all on function public.tmd_accept_direct_message(uuid) from public;
revoke all on function public.tmd_mark_direct_messages_read(uuid) from public;
grant execute on function public.tmd_start_direct_message(uuid, text) to authenticated;
grant execute on function public.tmd_accept_direct_message(uuid) to authenticated;
grant execute on function public.tmd_mark_direct_messages_read(uuid) to authenticated;

insert into storage.buckets(id, name, public)
values ('tmd-dm-media', 'tmd-dm-media', false)
on conflict (id) do nothing;

drop policy if exists "DM participants read their media" on storage.objects;
create policy "DM participants read their media" on storage.objects
  for select to authenticated using (
    bucket_id = 'tmd-dm-media'
    and split_part(name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.tmd_dm_is_participant(split_part(name, '/', 1)::uuid)
  );
drop policy if exists "DM participants upload their media" on storage.objects;
create policy "DM participants upload their media" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'tmd-dm-media'
    and split_part(name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and split_part(name, '/', 2) = auth.uid()::text
    and exists (select 1 from public.tmd_dm_conversations c
      where c.id = split_part(name, '/', 1)::uuid and (c.user_one = auth.uid() or c.user_two = auth.uid()))
  );

do $publication$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.tmd_dm_messages;
    exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.tmd_dm_members;
    exception when duplicate_object then null; end;
  end if;
end;
$publication$;
