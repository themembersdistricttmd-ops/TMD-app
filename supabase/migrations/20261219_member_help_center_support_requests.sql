create table if not exists public.support_requests (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 email text not null,
 category text not null check (category in ('account','artist','safety','billing','technical','other')),
 subject text not null check (char_length(subject) between 4 and 120),
 message text not null check (char_length(message) between 20 and 5000),
 status text not null default 'open' check (status in ('open','in_progress','resolved','closed')),
 admin_reply text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.support_requests enable row level security;
drop policy if exists "Members create own support requests" on public.support_requests;
create policy "Members create own support requests" on public.support_requests for insert to authenticated
with check (user_id = (select auth.uid()) and lower(email)=lower(coalesce((select auth.jwt()->>'email'),'')));
drop policy if exists "Members read own support requests" on public.support_requests;
create policy "Members read own support requests" on public.support_requests for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_tmd_admin()));
drop policy if exists "TMD admins update support requests" on public.support_requests;
create policy "TMD admins update support requests" on public.support_requests for update to authenticated
using ((select public.is_tmd_admin())) with check ((select public.is_tmd_admin()));
create index if not exists support_requests_user_created_idx on public.support_requests(user_id,created_at desc);
