insert into public.member_profiles (user_id, display_name)
select
  u.id,
  coalesce(nullif(btrim(u.raw_user_meta_data ->> 'display_name'), ''), 'District Member')
from auth.users as u
on conflict (user_id) do nothing;
