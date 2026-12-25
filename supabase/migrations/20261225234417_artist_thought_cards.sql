create table if not exists public.artist_thought_cards (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.artist_profiles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  thought text not null check (char_length(trim(thought)) between 1 and 500),
  created_at timestamptz not null default now()
);

create index if not exists artist_thought_cards_created_at_idx
  on public.artist_thought_cards (created_at desc);
create index if not exists artist_thought_cards_artist_id_idx
  on public.artist_thought_cards (artist_id, created_at desc);

alter table public.artist_thought_cards enable row level security;

grant select, insert, delete on public.artist_thought_cards to authenticated;

drop policy if exists "Active artists and members can read artist thoughts" on public.artist_thought_cards;
create policy "Active artists and members can read artist thoughts"
  on public.artist_thought_cards for select to authenticated
  using (exists (
    select 1 from public.artist_profiles ap
    where ap.id = artist_thought_cards.artist_id and ap.status = 'active'
  ));

drop policy if exists "Artists can create their own thoughts" on public.artist_thought_cards;
create policy "Artists can create their own thoughts"
  on public.artist_thought_cards for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.artist_profiles ap
      where ap.id = artist_thought_cards.artist_id
        and ap.user_id = auth.uid()
        and ap.status = 'active'
    )
  );

drop policy if exists "Artists can delete their own thoughts" on public.artist_thought_cards;
create policy "Artists can delete their own thoughts"
  on public.artist_thought_cards for delete to authenticated
  using (user_id = auth.uid());
