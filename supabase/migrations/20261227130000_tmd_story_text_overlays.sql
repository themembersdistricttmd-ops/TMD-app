-- TMD Stories: text overlay layer saved with the story media.
alter table public.artist_stories
  add column if not exists overlay_text text;

alter table public.artist_stories
  drop constraint if exists artist_stories_overlay_text_check;

alter table public.artist_stories
  add constraint artist_stories_overlay_text_check
  check (overlay_text is null or char_length(overlay_text) <= 240);
