-- Server-side playback qualification needs both wall-clock and media-position progress.
alter table public.tmd_playback_sessions
  add column if not exists last_media_position_seconds numeric(10,2) not null default 0;
