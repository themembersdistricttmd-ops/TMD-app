"use client";

import { useMemo, useState } from "react";
import { useTMDMusicPlayer, type TMDTrack } from "@/components/TMDMusicPlayer";

type CatalogTrack = TMDTrack & { artistId: string; createdAt: string };
type ArtistGroup = { id: string; name: string; tracks: CatalogTrack[] };
type Shelf = { title: string; subtitle: string; tracks: CatalogTrack[]; tone: number };

const tones = [
  "from-[#7f1d1d] via-[#301010] to-[#090909]",
  "from-[#542020] via-[#241313] to-[#090909]",
  "from-[#8b2525] via-[#171717] to-[#050505]",
  "from-[#3f1717] via-[#181818] to-[#090909]",
  "from-[#6b2020] via-[#291010] to-[#080808]",
];

export default function MusicCatalog({ tracks }: { tracks: CatalogTrack[] }) {
  const player = useTMDMusicPlayer();
  const [view, setView] = useState<"home" | "tracks" | "artists">("home");
  const [query, setQuery] = useState("");
  const [artistFilter, setArtistFilter] = useState("all");
  const [showSearch, setShowSearch] = useState(false);

  const queue = useMemo(() => tracks.map(({ id, title, artist, src, artworkUrl }) => ({ id, title, artist, src, artworkUrl })), [tracks]);
  const artists = useMemo<ArtistGroup[]>(() => {
    const grouped = new Map<string, ArtistGroup>();
    tracks.forEach(track => {
      const key = track.artistId || track.artist;
      const found = grouped.get(key);
      if (found) found.tracks.push(track);
      else grouped.set(key, { id: key, name: track.artist, tracks: [track] });
    });
    return [...grouped.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [tracks]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return tracks.filter(track => (!term || track.title.toLowerCase().includes(term) || track.artist.toLowerCase().includes(term)) && (artistFilter === "all" || track.artistId === artistFilter));
  }, [tracks, query, artistFilter]);

  const shelves = useMemo<Shelf[]>(() => {
    const newest = [...tracks].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const madeForDistrict = [...tracks].sort((a, b) => a.artist.localeCompare(b.artist));
    const artistPicks = artists.flatMap(artist => artist.tracks.slice(0, 2)).slice(0, 12);
    return [
      { title: "Made for the District", subtitle: "A TMD rotation built from the roster", tracks: madeForDistrict.slice(0, 12), tone: 0 },
      { title: "Fresh from the District", subtitle: "The latest releases in the building", tracks: newest.slice(0, 12), tone: 2 },
      { title: "Artist radio", subtitle: "A little more from the voices of TMD", tracks: artistPicks, tone: 4 },
    ].filter(shelf => shelf.tracks.length);
  }, [tracks, artists]);

  function play(track: CatalogTrack, list: CatalogTrack[] = tracks) {
    player.playTrack(track, list.map(({ id, title, artist, src, artworkUrl }) => ({ id, title, artist, src, artworkUrl })));
  }
  function playAll(list: CatalogTrack[]) { if (list.length) play(list[0], list); }
  function openArtist(id: string) { setArtistFilter(id); setView("tracks"); setQuery(""); }

  if (!tracks.length) {
    return <section className="mt-7 overflow-hidden rounded-[30px] border border-white/10 bg-[#0c0c0c]">
      <div className="relative overflow-hidden bg-[radial-gradient(ellipse_at_80%_0%,rgba(190,30,40,.32),transparent_45%),linear-gradient(120deg,#1b0a0b,#080808_70%)] px-6 py-10 sm:px-10 sm:py-14">
        <p className="text-[10px] font-black tracking-[.32em] text-red-300">TMD MUSIC</p><h2 className="mt-4 max-w-xl text-4xl font-black leading-[.98] tracking-[-.05em] sm:text-6xl">The District<br/>has a sound.</h2>
        <p className="mt-4 max-w-md text-sm leading-6 text-zinc-400">The listening room is ready. Approved artist releases will land here as they go live.</p>
      </div>
      <div className="flex items-center gap-4 border-t border-white/10 p-6"><div className="grid h-14 w-14 place-items-center rounded-2xl border border-red-300/20 bg-red-500/10 text-xl font-black">♫</div><div><p className="font-bold">First releases are on the way</p><p className="mt-1 text-xs text-zinc-500">The catalog will update as TMD clears new music.</p></div></div>
    </section>;
  }

  return <section className="mt-5 pb-10">
    <header className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-red-500 text-lg font-black shadow-lg shadow-red-950/40">♫</div><div><p className="text-[9px] font-black tracking-[.3em] text-red-300">THE MEMBERS DISTRICT</p><h1 className="text-xl font-black tracking-tight">Music</h1></div></div>
      <button type="button" onClick={() => { setShowSearch(v => !v); setView("tracks"); }} aria-label="Search music" className="grid h-11 w-11 place-items-center rounded-full border border-white/10 bg-white/[.04] text-xl text-white hover:border-red-300/40">⌕</button>
    </header>

    <div className="mt-6 flex gap-2 overflow-x-auto pb-1">
      {[["home","For you"],["tracks","Music"],["artists","Artists"]].map(([key,label]) => <button key={key} type="button" onClick={() => { setView(key as "home"|"tracks"|"artists"); if (key !== "tracks") { setQuery(""); setArtistFilter("all"); } }} className={"shrink-0 rounded-full px-5 py-2.5 text-xs font-bold transition " + (view===key ? "bg-white text-black" : "border border-white/10 bg-white/[.04] text-zinc-300 hover:bg-white/10")}>{label}</button>)}
    </div>

    {showSearch && <div className="mt-4 flex items-center gap-3 rounded-2xl border border-red-300/25 bg-[#111] px-4 py-3"><span className="text-zinc-500">⌕</span><input autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder="What do you want to hear?" className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-zinc-600"/><button type="button" onClick={() => {setQuery("");setShowSearch(false);}} className="text-lg text-zinc-500">×</button></div>}

    {view === "home" && <>
      <div className="relative mt-6 min-h-[340px] overflow-hidden rounded-[30px] border border-red-300/20 bg-[radial-gradient(ellipse_at_82%_16%,rgba(220,38,38,.38),transparent_40%),linear-gradient(130deg,#2a0c0e_0%,#12090a_48%,#070707_100%)] p-6 sm:min-h-[390px] sm:p-9">
        <div className="pointer-events-none absolute -right-12 top-4 h-64 w-64 rounded-full border border-red-200/10 sm:right-10 sm:h-80 sm:w-80"><div className="absolute inset-7 rounded-full border border-red-200/10"><div className="absolute inset-7 rounded-full border border-red-200/10"/></div></div>
        <div className="relative flex h-full min-h-[285px] flex-col justify-between">
          <div><p className="text-[9px] font-black tracking-[.34em] text-red-200">THE DISTRICT LISTENING EXPERIENCE</p><h2 className="mt-5 max-w-lg text-5xl font-black leading-[.92] tracking-[-.06em] sm:text-7xl">Press play.<br/><span className="text-red-300">Enter TMD.</span></h2><p className="mt-4 max-w-sm text-sm leading-6 text-zinc-300">The music, the artists, the next wave. All in one place.</p></div>
          <div className="flex flex-wrap items-center gap-3"><button type="button" onClick={() => playAll(tracks)} className="inline-flex h-12 items-center gap-3 rounded-full bg-red-500 px-7 text-xs font-black text-white shadow-xl shadow-red-950/40 transition hover:bg-red-400"><span className="text-base">▶</span> PLAY THE DISTRICT</button><button type="button" onClick={() => setView("artists")} className="h-12 rounded-full border border-white/20 bg-black/20 px-6 text-xs font-bold text-white hover:bg-white/10">EXPLORE ARTISTS</button></div>
        </div>
      </div>

      <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3"><button type="button" onClick={() => setView("tracks")} className="rounded-2xl border border-white/10 bg-[#111] p-4 text-left"><p className="text-2xl font-black">{tracks.length}</p><p className="mt-1 text-xs text-zinc-500">Releases to play</p></button><button type="button" onClick={() => setView("artists")} className="rounded-2xl border border-white/10 bg-[#111] p-4 text-left"><p className="text-2xl font-black">{artists.length}</p><p className="mt-1 text-xs text-zinc-500">Artists in rotation</p></button><button type="button" onClick={() => playAll(tracks)} className="col-span-2 flex items-center justify-between rounded-2xl border border-red-300/15 bg-red-500/[.07] p-4 text-left sm:col-span-1"><div><p className="text-sm font-bold">Start listening</p><p className="mt-1 text-xs text-zinc-500">Play the full catalog</p></div><span className="grid h-10 w-10 place-items-center rounded-full bg-red-500 text-sm">▶</span></button></div>

      {shelves.map(shelf => <MusicShelf key={shelf.title} shelf={shelf} activeId={player.track?.id || null} playing={player.playing} onPlay={track => play(track,shelf.tracks)} onPlayAll={() => playAll(shelf.tracks)} />)}
      <div className="mt-9 flex items-end justify-between"><div><p className="text-[9px] font-black tracking-[.28em] text-red-300">THE ROSTER</p><h3 className="mt-2 text-2xl font-black">Find your next favorite</h3></div><button type="button" onClick={() => setView("artists")} className="text-xs font-bold text-zinc-400">All artists →</button></div>
      <ArtistRail artists={artists} onSelect={openArtist}/>
    </>}

    {view === "tracks" && <div className="mt-7">
      <div className="flex items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.28em] text-red-300">TMD LIBRARY</p><h2 className="mt-2 text-3xl font-black">{artistFilter==="all" ? "All music" : artists.find(a=>a.id===artistFilter)?.name || "Artist music"}</h2></div><button type="button" onClick={() => playAll(filtered)} className="rounded-full bg-red-500 px-5 py-3 text-xs font-black">▶ PLAY ALL</button></div>
      <div className="mt-5 flex gap-2 overflow-x-auto pb-2"><button type="button" onClick={() => setArtistFilter("all")} className={"shrink-0 rounded-full border px-4 py-2 text-[10px] font-bold " + (artistFilter==="all"?"border-red-300/40 bg-red-300/10 text-red-100":"border-white/10 text-zinc-500")}>All artists</button>{artists.map(artist=><button key={artist.id} type="button" onClick={() => setArtistFilter(artist.id)} className={"shrink-0 rounded-full border px-4 py-2 text-[10px] font-bold " + (artistFilter===artist.id?"border-red-300/40 bg-red-300/10 text-red-100":"border-white/10 text-zinc-500")}>{artist.name}</button>)}</div>
      <div className="mt-3 flex items-center gap-3 rounded-xl border border-white/10 bg-[#101010] px-4 py-3"><span className="text-zinc-500">⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search tracks and artists" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-zinc-600"/>{query&&<button type="button" onClick={()=>setQuery("")} className="text-zinc-500">×</button>}</div>
      <div className="mt-5 flex items-center justify-between"><p className="text-xs text-zinc-500">{filtered.length} {filtered.length===1?"track":"tracks"}</p><p className="text-[9px] font-bold tracking-[.18em] text-zinc-600">APPROVED RELEASES</p></div>
      <div className="mt-3 divide-y divide-white/[.07]">{filtered.map((track,index)=><TrackRow key={track.id} track={track} index={index} active={player.track?.id===track.id} playing={player.playing} onPlay={()=>player.track?.id===track.id?player.toggle():play(track,filtered)}/>)}</div>
      {!filtered.length&&<p className="py-16 text-center text-sm text-zinc-500">No music matches that search.</p>}
    </div>}

    {view === "artists" && <div className="mt-7"><p className="text-[9px] font-black tracking-[.28em] text-red-300">THE TMD ROSTER</p><h2 className="mt-2 text-3xl font-black">Artists</h2><p className="mt-2 text-sm text-zinc-500">Tap an artist to explore their music.</p><div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{artists.map((artist,index)=><button key={artist.id} type="button" onClick={()=>openArtist(artist.id)} className="group rounded-[24px] border border-white/10 bg-[#101010] p-3 text-left transition hover:border-red-300/35"><div className={"relative grid aspect-square place-items-center overflow-hidden rounded-[18px] bg-gradient-to-br "+tones[index%tones.length]}><span className="text-6xl font-black tracking-[-.08em] text-white/90">{artist.name.slice(0,1).toUpperCase()}</span><span className="absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-full bg-red-500 text-sm opacity-0 shadow-xl transition group-hover:opacity-100">▶</span></div><p className="mt-3 truncate text-sm font-black">{artist.name}</p><p className="mt-1 text-xs text-zinc-500">{artist.tracks.length} {artist.tracks.length===1?"release":"releases"}</p></button>)}</div></div>}
  </section>;
}

function MusicShelf({ shelf, activeId, playing, onPlay, onPlayAll }: { shelf: Shelf; activeId: string|null; playing: boolean; onPlay: (track:CatalogTrack)=>void; onPlayAll:()=>void }) {
  return <section className="mt-9"><div className="mb-4 flex items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.25em] text-red-300">TMD ROTATION</p><h3 className="mt-1 text-xl font-black">{shelf.title}</h3><p className="mt-1 text-xs text-zinc-500">{shelf.subtitle}</p></div><button type="button" onClick={onPlayAll} className="shrink-0 text-xs font-bold text-zinc-300 hover:text-white">Play all →</button></div><div className="flex gap-3 overflow-x-auto pb-3">{shelf.tracks.map((track,index)=><button key={track.id} type="button" onClick={()=>onPlay(track)} className="group w-[148px] shrink-0 text-left sm:w-[176px]"><div className={"relative aspect-square overflow-hidden rounded-[20px] border border-white/10 bg-gradient-to-br "+tones[(shelf.tone+index)%tones.length]}><div className="absolute -right-8 -top-8 h-36 w-36 rounded-full border border-white/10"/><div className="absolute inset-0 flex flex-col justify-between p-4"><span className="text-[8px] font-black tracking-[.25em] text-white/60">TMD MUSIC</span><span className="line-clamp-2 text-xl font-black leading-tight tracking-tight">{track.title}</span><span className="text-[9px] font-bold tracking-[.12em] text-white/65">{track.artist.toUpperCase()}</span></div><span className={"absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-full bg-red-500 text-sm text-white shadow-xl transition group-hover:scale-105 "+(activeId===track.id&&playing?"opacity-100":"opacity-0 group-hover:opacity-100")}>{activeId===track.id&&playing?"Ⅱ":"▶"}</span></div><p className="mt-3 truncate text-sm font-bold">{track.title}</p><p className="mt-1 truncate text-xs text-zinc-500">{track.artist}</p></button>)}</div></section>;
}

function ArtistRail({artists,onSelect}:{artists:ArtistGroup[];onSelect:(id:string)=>void}) {
  return <div className="mt-5 flex gap-4 overflow-x-auto pb-3">{artists.map((artist,index)=><button key={artist.id} type="button" onClick={()=>onSelect(artist.id)} className="flex w-[88px] shrink-0 flex-col items-center text-center"><span className={"grid h-[76px] w-[76px] place-items-center rounded-full border border-red-300/20 bg-gradient-to-br "+tones[index%tones.length]+" text-3xl font-black"}>{artist.name.slice(0,1).toUpperCase()}</span><span className="mt-2 w-full truncate text-xs font-bold">{artist.name}</span><span className="mt-1 text-[10px] text-zinc-500">Artist</span></button>)}</div>;
}

function TrackRow({track,index,active,playing,onPlay}:{track:CatalogTrack;index:number;active:boolean;playing:boolean;onPlay:()=>void}) {
  return <div className={"flex items-center gap-3 py-3 "+(active?"text-red-100":"text-white")}><span className="w-5 text-center text-xs tabular-nums text-zinc-600">{active&&playing?"♫":String(index+1).padStart(2,"0")}</span><div className={"grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-white/10 bg-gradient-to-br "+tones[index%tones.length]}><span className="text-xs font-black">TMD</span></div><button type="button" onClick={onPlay} className="min-w-0 flex-1 text-left"><span className="block truncate text-sm font-bold">{track.title}</span><span className="mt-1 block truncate text-xs text-zinc-500">{track.artist}</span></button><button type="button" onClick={onPlay} aria-label={active&&playing?"Pause "+track.title:"Play "+track.title} className={"grid h-10 w-10 place-items-center rounded-full transition "+(active?"bg-red-500 text-white":"text-zinc-400 hover:bg-white/10 hover:text-white")}>{active&&playing?"Ⅱ":"▶"}</button></div>;
}
