create table if not exists public.tmd_music_favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  release_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, release_id)
);
create index if not exists tmd_music_favorites_user_created_idx on public.tmd_music_favorites(user_id, created_at desc);

create table if not exists public.tmd_music_playlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tmd_music_playlists_user_created_idx on public.tmd_music_playlists(user_id, created_at desc);

create table if not exists public.tmd_music_playlist_tracks (
  playlist_id uuid not null references public.tmd_music_playlists(id) on delete cascade,
  release_id uuid not null,
  position integer not null default 0,
  added_at timestamptz not null default now(),
  primary key (playlist_id, release_id)
);
create index if not exists tmd_music_playlist_tracks_order_idx on public.tmd_music_playlist_tracks(playlist_id, position, added_at);

alter table public.tmd_music_favorites enable row level security;
alter table public.tmd_music_playlists enable row level security;
alter table public.tmd_music_playlist_tracks enable row level security;

drop policy if exists "Members manage own music favorites" on public.tmd_music_favorites;
create policy "Members manage own music favorites" on public.tmd_music_favorites
for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "Members manage own music playlists" on public.tmd_music_playlists;
create policy "Members manage own music playlists" on public.tmd_music_playlists
for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "Members manage tracks in own music playlists" on public.tmd_music_playlist_tracks;
create policy "Members manage tracks in own music playlists" on public.tmd_music_playlist_tracks
for all to authenticated using (
  exists (select 1 from public.tmd_music_playlists p where p.id = playlist_id and p.user_id = (select auth.uid()))
) with check (
  exists (select 1 from public.tmd_music_playlists p where p.id = playlist_id and p.user_id = (select auth.uid()))
);

grant select, insert, update, delete on public.tmd_music_favorites to authenticated;
grant select, insert, update, delete on public.tmd_music_playlists to authenticated;
grant select, insert, update, delete on public.tmd_music_playlist_tracks to authenticated;
