create or replace function public.tmd_admin_member_analytics()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if auth.uid() is null or not exists (
    select 1 from public.admin_users au where au.user_id = auth.uid()
  ) then
    raise exception 'Unauthorized';
  end if;

  with account_rows as (
    select
      u.id as user_id,
      u.email,
      u.created_at,
      u.last_sign_in_at,
      case when exists (
        select 1 from public.vip_members vm
        where lower(vm.email) = lower(u.email) and vm.status = 'active'
      ) then 'VIP' else 'Free' end as membership_status
    from auth.users u
    where u.deleted_at is null
  ),
  daily as (
    select d::date as day, count(a.user_id)::int as count
    from generate_series(current_date - 29, current_date, interval '1 day') d
    left join account_rows a on a.created_at >= d and a.created_at < d + interval '1 day'
    group by d::date
    order by d::date
  )
  select jsonb_build_object(
    'total_accounts', (select count(*)::int from account_rows),
    'active_accounts', (select count(*)::int from account_rows),
    'free_members', (select count(*)::int from account_rows where membership_status = 'Free'),
    'active_vip_members', (select count(*)::int from account_rows where membership_status = 'VIP'),
    'joined_today', (select count(*)::int from account_rows where created_at >= current_date),
    'joined_this_week', (select count(*)::int from account_rows where created_at >= date_trunc('week', now())),
    'joined_this_month', (select count(*)::int from account_rows where created_at >= date_trunc('month', now())),
    'daily_signups', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'count', count) order by day) from daily), '[]'::jsonb),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id', user_id,
        'email', email,
        'created_at', created_at,
        'last_sign_in_at', last_sign_in_at,
        'membership_status', membership_status
      ) order by created_at desc)
      from account_rows
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.tmd_admin_member_analytics() from public, anon;
grant execute on function public.tmd_admin_member_analytics() to authenticated;
