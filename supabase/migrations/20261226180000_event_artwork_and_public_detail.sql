-- Event artwork is part of the public event listing and its detail page.
alter table public.events add column if not exists image_url text;

create index if not exists events_status_date_idx
  on public.events (status, event_date asc nulls last);
