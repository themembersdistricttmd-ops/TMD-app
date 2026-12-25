do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'artist_thought_cards'
  ) then
    alter publication supabase_realtime add table public.artist_thought_cards;
  end if;
end
$$;