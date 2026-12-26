-- Privacy-safe, aggregate-only audience demographics for the TMD CEO dashboard.
-- Never returns member birth dates, emails, or individual interest records.
create or replace function public.tmd_admin_demographic_analytics()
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

  with age_rows as (
    select case
      when extract(year from age(current_date, mp.birth_date)) between 18 and 24 then '18–24'
      when extract(year from age(current_date, mp.birth_date)) between 25 and 34 then '25–34'
      when extract(year from age(current_date, mp.birth_date)) between 35 and 44 then '35–44'
      when extract(year from age(current_date, mp.birth_date)) between 45 and 54 then '45–54'
      when extract(year from age(current_date, mp.birth_date)) >= 55 then '55+'
      else 'Unknown'
    end as age_band
    from public.member_private mp
    join auth.users u on u.id = mp.user_id
    where u.deleted_at is null
  ),
  age_counts as (
    select age_band, count(*)::int as count
    from age_rows
    group by age_band
  ),
  interest_counts as (
    select trim(interest) as interest, count(*)::int as count
    from public.member_private mp
    join auth.users u on u.id = mp.user_id
    cross join lateral unnest(mp.interests) as interests(interest)
    where u.deleted_at is null and nullif(trim(interest), '') is not null
    group by trim(interest)
    order by count(*) desc, trim(interest)
    limit 8
  )
  select jsonb_build_object(
    'profiled_members', (select count(*)::int from age_rows),
    'age_bands', coalesce((select jsonb_agg(jsonb_build_object('label', age_band, 'count', count) order by
      case age_band when '18–24' then 1 when '25–34' then 2 when '35–44' then 3 when '45–54' then 4 when '55+' then 5 else 6 end
    ) from age_counts), '[]'::jsonb),
    'top_interests', coalesce((select jsonb_agg(jsonb_build_object('label', interest, 'count', count) order by count desc) from interest_counts), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.tmd_admin_demographic_analytics() from public, anon;
grant execute on function public.tmd_admin_demographic_analytics() to authenticated;
