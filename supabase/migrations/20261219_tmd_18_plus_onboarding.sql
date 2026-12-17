-- TMD 18+ registration and private member onboarding data.
-- Apply in the Supabase SQL editor before enabling account creation.

create table if not exists public.member_private (
  user_id uuid primary key references auth.users(id) on delete cascade,
  birth_date date not null,
  interests text[] not null default '{}',
  terms_accepted_at timestamptz not null,
  privacy_accepted_at timestamptz not null,
  guidelines_accepted_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint member_private_adult_only check (birth_date <= (current_date - interval '18 years')::date)
);

alter table public.member_private enable row level security;
revoke all on public.member_private from anon, authenticated;
grant select on public.member_private to authenticated;

drop policy if exists "Members can view their own private onboarding data" on public.member_private;
create policy "Members can view their own private onboarding data"
on public.member_private for select to authenticated
using (user_id = (select auth.uid()));

create or replace function public.handle_new_member_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_name text;
  requested_username text;
  requested_birth_date date;
  requested_interests text[];
begin
  if coalesce(new.raw_user_meta_data ->> 'birth_date', '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    raise exception 'TMD membership is limited to people who are at least 18 years old.';
  end if;

  requested_birth_date := (new.raw_user_meta_data ->> 'birth_date')::date;
  if requested_birth_date > (current_date - interval '18 years')::date then
    raise exception 'TMD membership is limited to people who are at least 18 years old.';
  end if;

  if coalesce((new.raw_user_meta_data ->> 'accepted_terms')::boolean, false) is not true
     or coalesce((new.raw_user_meta_data ->> 'accepted_privacy')::boolean, false) is not true
     or coalesce((new.raw_user_meta_data ->> 'accepted_guidelines')::boolean, false) is not true then
    raise exception 'Please accept the TMD Terms, Privacy Notice and Community Guidelines.';
  end if;

  requested_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1), 'District Member');
  requested_username := lower(coalesce(nullif(new.raw_user_meta_data ->> 'username', ''), ''));
  if requested_username !~ '^[a-z0-9_]{3,24}$' then
    raise exception 'Choose a valid TMD username (3–24 letters, numbers or underscores).';
  end if;

  requested_interests := array(
    select jsonb_array_elements_text(
      case when jsonb_typeof(new.raw_user_meta_data -> 'interests') = 'array'
        then new.raw_user_meta_data -> 'interests' else '[]'::jsonb end
    )
  );

  insert into public.member_profiles (user_id, username, display_name)
  values (new.id, requested_username, requested_name);

  insert into public.member_private (
    user_id, birth_date, interests, terms_accepted_at, privacy_accepted_at, guidelines_accepted_at
  ) values (
    new.id, requested_birth_date, requested_interests, now(), now(), now()
  );

  return new;
end;
$$;

-- Existing trigger already calls this function; replacing the function enforces
-- age and consent checks inside the database transaction, not only in the browser.
