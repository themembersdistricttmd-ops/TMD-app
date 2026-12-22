"use client";

import { useMemo, useState } from "react";
import { useTMDMusicPlayer, type TMDTrack } from "@/components/TMDMusicPlayer";

type CatalogTrack = TMDTrack & { artistId: string; createdAt: string };

type ArtistGroup = {
  id: string;
  name: string;
  tracks: CatalogTrack[];
};

const tabs = ["Listen now", "Tracks", "Artists"] as const;
type Tab = (typeof tabs)[number];

export default function MusicCatalog({ tracks }: { tracks: CatalogTrack[] }) {
  const player = useTMDMusicPlayer();
  const [tab, setTab] = useState<Tab>("Listen now");
  const [query, setQuery] = useState("");
  const [artistFilter, setArtistFilter] = useState("all");

  const queue = useMemo(
    () => tracks.map(({ id, title, artist, src, artworkUrl }) => ({ id, title, artist, src, artworkUrl })),
    [tracks]
  );
  const artists = useMemo<ArtistGroup[]>(() => {
    const grouped = new Map<string, ArtistGroup>();
    tracks.forEach((track) => {
      const key = track.artistId || track.artist;
      const existing = grouped.get(key);
      if (existing) existing.tracks.push(track);
      else grouped.set(key, { id: key, name: track.artist, tracks: [track] });
    });
    return [...grouped.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [tracks]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return tracks.filter((track) => {
      const matchesQuery = !term || track.title.toLowerCase().includes(term) || track.artist.toLowerCase().includes(term);
      const matchesArtist = artistFilter === "all" || track.artistId === artistFilter;
      return matchesQuery && matchesArtist;
    });
  }, [tracks, query, artistFilter]);

  function play(track: CatalogTrack) {
    player.playTrack(track, queue);
  }

  function playAll(list: CatalogTrack[]) {
    if (list.length) player.playTrack(list[0], list);
  }

  if (!tracks.length) {
    return (
      <section className="mt-8 overflow-hidden rounded-[28px] border border-white/10 bg-[#0d0d0d]">
        <div className="border-b border-white/[.07] px-6 py-7 sm:px-8">
          <p className="text-[9px] font-black tracking-[.28em] text-red-300">THE TMD LISTENING ROOM</p>
          <h2 className="mt-3 text-2xl font-black">The sound starts here.</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-400">Approved releases will appear in the TMD catalog as artists publish music. The player is ready for full-track playback as releases are added.</p>
        </div>
        <div className="flex items-center gap-4 p-6 sm:p-8">
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border border-red-300/20 bg-[radial-gradient(circle_at_30%_20%,#7f1d1d,#111_70%)] text-xl font-black">TMD</div>
          <div><p className="font-bold">No releases in the catalog yet</p><p className="mt-1 text-xs text-zinc-500">Check back when the next artist release is approved.</p></div>
        </div>
      </section>
    );
  }

  return (
    <section className="mt-8">
      <div className="flex flex-col gap-5 border-b border-white/10 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[9px] font-black tracking-[.3em] text-red-300">YOUR DISTRICT SOUNDTRACK</p>
          <h2 className="mt-2 text-3xl font-black tracking-tight">Listen to TMD.</h2>
          <p className="mt-2 text-sm text-zinc-500">Stream approved releases from the artists building the District.</p>
        </div>
        <button type="button" onClick={() => playAll(tracks)} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-red-500 px-6 text-xs font-black tracking-wide text-white transition hover:bg-red-400">
          <span className="text-base">▶</span> PLAY ALL
        </button>
      </div>

      <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-1 overflow-x-auto rounded-full border border-white/10 bg-[#0c0c0c] p-1">
          {tabs.map((item) => (
            <button key={item} type="button" onClick={() => setTab(item)} className={"shrink-0 rounded-full px-4 py-2.5 text-xs font-bold transition " + (tab === item ? "bg-white text-black" : "text-zinc-400 hover:text-white")}>{item}</button>
          ))}
        </div>
        <label className="flex h-12 w-full items-center gap-3 rounded-full border border-white/10 bg-[#0c0c0c] px-4 focus-within:border-red-400/50 lg:max-w-sm">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4 shrink-0 text-zinc-500"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></svg>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search songs or artists" className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-zinc-600" />
          {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="text-lg text-zinc-500">×</button>}
        </label>
      </div>

      {tab === "Listen now" && !query && (
        <>
          <div className="mt-8 grid gap-4 lg:grid-cols-[1.35fr_.9fr]">
            <div className="relative min-h-[270px] overflow-hidden rounded-[30px] border border-red-300/20 bg-[radial-gradient(ellipse_at_82%_10%,rgba(220,38,38,.34),transparent_42%),linear-gradient(125deg,#241010,#090909_68%)] p-6 shadow-[0_24px_70px_rgba(0,0,0,.28)] sm:p-8"><div className="pointer-events-none absolute -right-10 -top-16 h-72 w-72 rounded-full border border-red-200/10"/><div className="relative flex h-full flex-col justify-between sm:flex-row sm:items-end"><div className="max-w-xl"><p className="text-[9px] font-black tracking-[.34em] text-red-200">FEATURED RELEASE · TMD MUSIC</p><h3 className="mt-5 text-4xl font-black leading-[.98] tracking-[-.045em] sm:text-5xl">{tracks[0].title}</h3><p className="mt-3 text-sm font-semibold text-zinc-300">{tracks[0].artist}</p><p className="mt-2 max-w-sm text-xs leading-5 text-zinc-400">The latest sound moving through the District. Press play and keep the rotation going.</p><div className="mt-6 flex flex-wrap gap-2"><button type="button" onClick={() => play(tracks[0])} className="inline-flex h-12 items-center gap-3 rounded-full bg-red-500 px-6 text-xs font-black text-white shadow-lg transition hover:bg-red-400"><span>▶</span> PLAY RELEASE</button><button type="button" onClick={() => playAll(tracks)} className="h-12 rounded-full border border-white/20 bg-black/20 px-5 text-xs font-bold text-white transition hover:border-red-300/50">PLAY ALL</button></div></div><div className="mt-7 grid h-36 w-36 shrink-0 place-items-center self-center rounded-[26px] border border-white/15 bg-[radial-gradient(circle_at_30%_20%,#8f252b,#151515_68%)] p-4 text-center shadow-2xl sm:mb-1 sm:ml-8"><span className="text-[10px] font-black tracking-[.25em] text-white/65">THE MEMBERS</span><span className="text-4xl font-black leading-none tracking-[-.08em]">TMD</span><span className="text-[9px] font-bold tracking-[.2em] text-red-100">DISTRICT SOUND</span></div></div></div>
            <div className="rounded-[28px] border border-white/10 bg-[#0d0d0d] p-5 sm:p-6">
              <p className="text-[9px] font-black tracking-[.28em] text-zinc-500">IN THE DISTRICT</p>
              <div className="mt-5 flex items-center justify-between"><div><p className="text-3xl font-black tabular-nums">{tracks.length}</p><p className="mt-1 text-xs text-zinc-500">approved tracks</p></div><div className="h-12 w-12 rounded-2xl border border-red-300/20 bg-red-400/[.07] p-3 text-center text-red-200">♫</div></div>
              <div className="my-5 h-px bg-white/[.07]"/>
              <div className="flex items-center justify-between"><div><p className="text-3xl font-black tabular-nums">{artists.length}</p><p className="mt-1 text-xs text-zinc-500">artists in rotation</p></div><div className="h-12 w-12 rounded-2xl border border-white/10 bg-white/[.04] p-3 text-center text-zinc-300">◎</div></div>
              <button type="button" onClick={() => setTab("Artists")} className="mt-5 text-xs font-bold text-red-300 hover:text-red-200">Browse the roster →</button>
            </div>
          </div>

          <div className="mt-9 flex items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.28em] text-red-300">FRESH FROM THE DISTRICT</p><h3 className="mt-2 text-2xl font-black">Recently added</h3></div><button type="button" onClick={() => setTab("Tracks")} className="text-xs font-bold text-zinc-400 hover:text-white">All tracks →</button></div>
          <TrackList tracks={tracks.slice(0, 8)} activeId={player.track?.id || null} playing={player.playing} onPlay={play} />
          <ArtistShelf artists={artists} onSelect={(id) => { setArtistFilter(id); setTab("Tracks"); }} />
        </>
      )}

      {(tab === "Tracks" || (tab === "Listen now" && query)) && (
        <div className="mt-8">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.28em] text-red-300">TMD LIBRARY</p><h3 className="mt-2 text-2xl font-black">{query ? "Search results" : "All tracks"}</h3></div><span className="text-xs text-zinc-500">{filtered.length} {filtered.length === 1 ? "track" : "tracks"}</span></div>
          <div className="mb-4 flex gap-2 overflow-x-auto pb-1"><button type="button" onClick={() => setArtistFilter("all")} className={"shrink-0 rounded-full border px-3 py-2 text-[10px] font-bold " + (artistFilter === "all" ? "border-red-300/40 bg-red-300/10 text-red-100" : "border-white/10 text-zinc-500")}>All artists</button>{artists.map(artist => <button key={artist.id} type="button" onClick={() => setArtistFilter(artist.id)} className={"shrink-0 rounded-full border px-3 py-2 text-[10px] font-bold " + (artistFilter === artist.id ? "border-red-300/40 bg-red-300/10 text-red-100" : "border-white/10 text-zinc-500")}>{artist.name}</button>)}</div>
          <TrackList tracks={filtered} activeId={player.track?.id || null} playing={player.playing} onPlay={play} />
        </div>
      )}

      {tab === "Artists" && (
        <div className="mt-8">
          <p className="text-[9px] font-black tracking-[.28em] text-red-300">THE TMD ROSTER</p><h3 className="mt-2 text-2xl font-black">Artists</h3>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {artists.map(artist => <button key={artist.id} type="button" onClick={() => { setArtistFilter(artist.id); setTab("Tracks"); }} className="group rounded-[24px] border border-white/10 bg-[#0d0d0d] p-4 text-left transition hover:border-red-300/35">
              <div className="grid aspect-square place-items-center overflow-hidden rounded-full border border-red-300/15 bg-[radial-gradient(circle_at_30%_20%,#5b1717,#151515_68%)] text-4xl font-black text-white transition group-hover:scale-[.98]">{artist.name.slice(0,1).toUpperCase()}</div>
              <p className="mt-4 truncate text-sm font-black">{artist.name}</p><p className="mt-1 text-xs text-zinc-500">{artist.tracks.length} {artist.tracks.length === 1 ? "release" : "releases"}</p>
            </button>)}
          </div>
        </div>
      )}
    </section>
  );
}

function TrackList({ tracks, activeId, playing, onPlay }: { tracks: CatalogTrack[]; activeId: string | null; playing: boolean; onPlay: (track: CatalogTrack) => void }) {
  if (!tracks.length) return <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-sm text-zinc-500">No tracks match that search.</div>;
  return <div className="mt-4 divide-y divide-white/[.07] overflow-hidden rounded-[24px] border border-white/[.08] bg-[#0c0c0c] px-3">
    {tracks.map((track, index) => {
      const active = activeId === track.id;
      return <div key={track.id} className={"group flex items-center gap-3 py-3 " + (active ? "text-red-100" : "text-white")}>
        <span className="w-5 shrink-0 text-center text-xs tabular-nums text-zinc-600">{active && playing ? "♫" : String(index + 1).padStart(2, "0")}</span>
        <div className="relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl border border-white/10 bg-[radial-gradient(circle_at_30%_20%,#81232a,#141414_72%)] text-center shadow-lg"><span className="text-[8px] font-black tracking-[.2em] text-white/60">TMD</span><span className="max-w-[90%] truncate text-[10px] font-black text-white">{track.title.slice(0,16)}</span></div>
        <button type="button" onClick={() => onPlay(track)} className="min-w-0 flex-1 text-left"><span className="block truncate text-sm font-bold">{track.title}</span><span className="mt-1 block truncate text-xs text-zinc-500">{track.artist}</span></button>
        <button type="button" onClick={() => onPlay(track)} aria-label={(active && playing ? "Restart " : "Play ") + track.title} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-zinc-400 transition hover:bg-white/10 hover:text-white">{active && playing ? "Ⅱ" : "▶"}</button>
      </div>;
    })}
  </div>;
}

function ArtistShelf({ artists, onSelect }: { artists: ArtistGroup[]; onSelect: (id: string) => void }) {
  if (!artists.length) return null;
  return <div className="mt-10"><div className="mb-4 flex items-end justify-between"><div><p className="text-[9px] font-black tracking-[.28em] text-red-300">MEET THE VOICES</p><h3 className="mt-2 text-2xl font-black">Artists in rotation</h3></div></div><div className="flex gap-3 overflow-x-auto pb-3">{artists.map(artist => <button key={artist.id} type="button" onClick={() => onSelect(artist.id)} className="w-32 shrink-0 rounded-2xl border border-white/10 bg-[#0d0d0d] p-3 text-left transition hover:border-red-300/30"><div className="grid h-20 w-20 place-items-center rounded-full border border-red-300/20 bg-[radial-gradient(circle_at_30%_20%,#5b1717,#151515_68%)] text-2xl font-black">{artist.name.slice(0,1).toUpperCase()}</div><p className="mt-3 truncate text-xs font-black">{artist.name}</p><p className="mt-1 text-[10px] text-zinc-500">{artist.tracks.length} releases</p></button>)}</div></div>;
}
