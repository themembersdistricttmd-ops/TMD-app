-- Add privacy-safe demographic aggregates to the existing owner-only analytics RPC.
-- Raw birth dates and member interest records never leave this function as individual rows.
create or replace function public.tmd_admin_member_analytics()
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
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
      u.raw_user_meta_data,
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
    group by d::date order by d::date
  ),
  age_source as (
    select
      case
        when date_part('year', age(current_date, (raw_user_meta_data->>'birth_date')::date)) between 18 and 24 then '18–24'
        when date_part('year', age(current_date, (raw_user_meta_data->>'birth_date')::date)) between 25 and 34 then '25–34'
        when date_part('year', age(current_date, (raw_user_meta_data->>'birth_date')::date)) between 35 and 44 then '35–44'
        when date_part('year', age(current_date, (raw_user_meta_data->>'birth_date')::date)) between 45 and 54 then '45–54'
        when date_part('year', age(current_date, (raw_user_meta_data->>'birth_date')::date)) >= 55 then '55+'
        else null
      end as age_band
    from account_rows
    where raw_user_meta_data->>'birth_date' ~ '^\d{4}-\d{2}-\d{2}$'
  ),
  age_counts as (
    select age_band as label, count(*)::int as count
    from age_source
    where age_band is not null
    group by age_band
  ),
  interest_source as (
    select lower(btrim(value)) as label
    from account_rows a
    cross join lateral jsonb_array_elements_text(
      case
        when jsonb_typeof(a.raw_user_meta_data->'interests') = 'array'
        then a.raw_user_meta_data->'interests'
        else '[]'::jsonb
      end
    ) as interest(value)
    where length(btrim(value)) between 1 and 60
  ),
  interest_counts as (
    select initcap(label) as label, count(*)::int as count
    from interest_source
    group by label
    order by count desc, label
    limit 8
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
    ), '[]'::jsonb),
    'demographics', jsonb_build_object(
      'age_bands', coalesce((select jsonb_agg(jsonb_build_object('label', label, 'count', count) order by
        case label when '18–24' then 1 when '25–34' then 2 when '35–44' then 3 when '45–54' then 4 else 5 end
      ) from age_counts), '[]'::jsonb),
      'interests', coalesce((select jsonb_agg(jsonb_build_object('label', label, 'count', count) order by count desc, label) from interest_counts), '[]'::jsonb),
      'profiles_with_birth_date', (select count(*)::int from account_rows where raw_user_meta_data->>'birth_date' ~ '^\d{4}-\d{2}-\d{2}$'),
      'profiles_with_interests', (select count(*)::int from account_rows where jsonb_typeof(raw_user_meta_data->'interests') = 'array')
    )
  ) into v_result;

  return v_result;
end;
$function$;
