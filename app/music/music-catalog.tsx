"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useTMDMusicPlayer, type TMDTrack } from "@/components/TMDMusicPlayer";
import VerifiedBadge from "@/components/VerifiedBadge";

type CatalogTrack = TMDTrack & { artistId: string; createdAt: string };
type Artist = { id: string; userId: string; name: string; photoUrl: string | null; coverUrl: string | null };
type Playlist = { id: string; name: string; created_at: string };
type View = "listen" | "search" | "library" | "artists" | "artist" | "playlist" | "favorites";

const art = [
  "from-[#7f1d1d] via-[#301010] to-[#090909]",
  "from-[#542020] via-[#241313] to-[#090909]",
  "from-[#8b2525] via-[#171717] to-[#050505]",
  "from-[#3f1717] via-[#181818] to-[#090909]",
  "from-[#6b2020] via-[#291010] to-[#080808]",
];

export default function MusicCatalog({ tracks, artists }: { tracks: CatalogTrack[]; artists: Artist[] }) {
  const player = useTMDMusicPlayer();
  const db = useMemo(() => createClient(), []);
  const [view, setView] = useState<View>("listen");
  const [query, setQuery] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [playlistTrackIds, setPlaylistTrackIds] = useState<Record<string, string[]>>({});
  const [selectedArtist, setSelectedArtist] = useState<Artist | null>(null);
  const [selectedPlaylist, setSelectedPlaylist] = useState<Playlist | null>(null);
  const [playlistName, setPlaylistName] = useState("");
  const [addingTrack, setAddingTrack] = useState<CatalogTrack | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [playbackSessionId, setPlaybackSessionId] = useState<string | null>(null);

  const refreshLibrary = async (uid: string) => {
    const [{ data: favs }, { data: lists }] = await Promise.all([
      db.from("tmd_music_favorites").select("release_id").eq("user_id", uid),
      db.from("tmd_music_playlists").select("id,name,created_at").eq("user_id", uid).order("created_at", { ascending: false }),
    ]);
    setFavorites((favs || []).map((row: { release_id: string }) => row.release_id));
    const nextLists = (lists || []) as Playlist[];
    setPlaylists(nextLists);
    if (nextLists.length) {
      const { data: items } = await db.from("tmd_music_playlist_tracks").select("playlist_id,release_id,position").in("playlist_id", nextLists.map(list => list.id)).order("position");
      const grouped: Record<string, string[]> = {};
      (items || []).forEach((item: { playlist_id: string; release_id: string }) => {
        (grouped[item.playlist_id] ||= []).push(item.release_id);
      });
      setPlaylistTrackIds(grouped);
    } else setPlaylistTrackIds({});
  };

  useEffect(() => {
    let active = true;
    db.auth.getUser().then(async ({ data }) => {
      if (!active) return;
      const uid = data.user?.id || null;
      setUserId(uid);
      if (uid) await refreshLibrary(uid);
    });
    const { data: listener } = db.auth.onAuthStateChange((_event, session) => {
      const uid = session?.user?.id || null;
      setUserId(uid);
      if (uid) void refreshLibrary(uid);
      else { setFavorites([]); setPlaylists([]); setPlaylistTrackIds({}); }
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, [db]);

  useEffect(() => {
    if (!userId || !player.track?.id || !player.playing) return;
    let active = true;
    let sessionId: string | null = null;
    fetch("/api/monetization/playback", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "start", releaseId: player.track.id }),
    }).then(response => response.ok ? response.json() : null).then(result => {
      if (result?.sessionId) {
        sessionId = result.sessionId;
        if (active) setPlaybackSessionId(result.sessionId);
      }
    }).catch(() => {});
    return () => {
      active = false;
      if (sessionId) void fetch("/api/monetization/playback", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "stop", sessionId }),
      }).catch(() => {});
      setPlaybackSessionId(current => current === sessionId ? null : current);
    };
  }, [userId, player.track?.id, player.playing]);

  useEffect(() => {
    if (!playbackSessionId || !player.playing) return;
    const heartbeat = () => {
      void fetch("/api/monetization/playback", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "heartbeat", sessionId: playbackSessionId }),
      }).then(async response => {
        if (!response.ok) return;
        const result = await response.json();
        if (result.qualified) setNotice("Qualified play recorded for creator review.");
      }).catch(() => {});
    };
    const timer = window.setInterval(heartbeat, 15000);
    return () => window.clearInterval(timer);
  }, [playbackSessionId, player.playing]);

  const filteredTracks = useMemo(() => {
    const term = query.trim().toLowerCase();
    return tracks.filter(track => !term || track.title.toLowerCase().includes(term) || track.artist.toLowerCase().includes(term));
  }, [tracks, query]);
  const favoriteTracks = useMemo(() => tracks.filter(track => favorites.includes(track.id)), [tracks, favorites]);
  const artistTracks = useMemo(() => selectedArtist ? tracks.filter(track => track.artistId === selectedArtist.id) : [], [tracks, selectedArtist]);
  const currentPlaylistTracks = useMemo(() => selectedPlaylist ? (playlistTrackIds[selectedPlaylist.id] || []).map(id => tracks.find(track => track.id === id)).filter(Boolean) as CatalogTrack[] : [], [selectedPlaylist, playlistTrackIds, tracks]);

  function playList(list: CatalogTrack[], track?: CatalogTrack) {
    if (!list.length) return;
    const chosen = track || list[0];
    player.playTrack(chosen, list.map(({ id, title, artist, src, artworkUrl }) => ({ id, title, artist, src, artworkUrl })));
    player.openPlayer();
  }
  function openArtist(artist: Artist) { setSelectedArtist(artist); setView("artist"); setQuery(""); }
  function openPlaylist(playlist: Playlist) { setSelectedPlaylist(playlist); setView("playlist"); }

  async function toggleFavorite(track: CatalogTrack) {
    if (!userId) { setNotice("Sign in to save favorites to Your Library."); return; }
    const isSaved = favorites.includes(track.id);
    setFavorites(current => isSaved ? current.filter(id => id !== track.id) : [...current, track.id]);
    const result = isSaved
      ? await db.from("tmd_music_favorites").delete().eq("user_id", userId).eq("release_id", track.id)
      : await db.from("tmd_music_favorites").insert({ user_id: userId, release_id: track.id });
    if (result.error) {
      setFavorites(current => isSaved ? [...current, track.id] : current.filter(id => id !== track.id));
      setNotice(result.error.message);
    }
  }

  async function createPlaylist() {
    const name = playlistName.trim();
    if (!userId) { setNotice("Sign in to create playlists."); return; }
    if (!name || busy) return;
    setBusy(true);
    const { data, error } = await db.from("tmd_music_playlists").insert({ user_id: userId, name }).select("id,name,created_at").single();
    if (error) setNotice(error.message);
    else { setPlaylists(current => [data as Playlist, ...current]); setPlaylistName(""); setSelectedPlaylist(data as Playlist); setView("playlist"); setNotice("Playlist created."); }
    setBusy(false);
  }

  async function addToPlaylist(playlist: Playlist, track: CatalogTrack) {
    const existing = playlistTrackIds[playlist.id] || [];
    if (existing.includes(track.id)) { setNotice("That release is already in this playlist."); return; }
    const { error } = await db.from("tmd_music_playlist_tracks").insert({ playlist_id: playlist.id, release_id: track.id, position: existing.length });
    if (error) setNotice(error.message);
    else { setPlaylistTrackIds(current => ({ ...current, [playlist.id]: [...(current[playlist.id] || []), track.id] })); setAddingTrack(null); setNotice("Added to " + playlist.name + "."); }
  }

  async function removeFromPlaylist(playlist: Playlist, track: CatalogTrack) {
    const { error } = await db.from("tmd_music_playlist_tracks").delete().eq("playlist_id", playlist.id).eq("release_id", track.id);
    if (error) setNotice(error.message);
    else setPlaylistTrackIds(current => ({ ...current, [playlist.id]: (current[playlist.id] || []).filter(id => id !== track.id) }));
  }

  async function deletePlaylist(playlist: Playlist) {
    const { error } = await db.from("tmd_music_playlists").delete().eq("id", playlist.id);
    if (error) setNotice(error.message);
    else { setPlaylists(current => current.filter(item => item.id !== playlist.id)); setPlaylistTrackIds(current => { const next = { ...current }; delete next[playlist.id]; return next; }); setSelectedPlaylist(null); setView("library"); setNotice("Playlist deleted."); }
  }

  return (
    <section className="pb-12">
      <header className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-red-600 text-lg font-black shadow-lg shadow-red-950/40">♫</div>
          <div><p className="text-[9px] font-black tracking-[.32em] text-red-300">THE MEMBERS DISTRICT</p><h1 className="text-xl font-black tracking-tight">TMD MUSIC</h1></div>
        </div>
        <button type="button" onClick={() => setView("search")} aria-label="Search TMD Music" className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/[.04] text-xl">⌕</button>
      </header>

      <nav aria-label="Music platform" className="sticky top-0 z-30 -mx-4 mt-3 flex gap-1 overflow-x-auto border-b border-white/10 bg-[#070707]/95 px-4 py-2 backdrop-blur-xl sm:-mx-6 sm:px-6">
        {([["listen","Listen"],["search","Search"],["library","Your Library"],["artists","Artists"]] as [View,string][]).map(([key,label]) =>
          <button key={key} type="button" onClick={() => { setView(key); if (key === "search") setQuery(""); }} className={"shrink-0 rounded-full px-4 py-2.5 text-xs font-bold transition " + (view===key || (key==="library" && ["favorites","playlist"].includes(view)) ? "bg-white text-black" : "text-zinc-400 hover:bg-white/[.06] hover:text-white")}>{label}</button>
        )}
      </nav>

      {notice && <div className="mt-3 flex items-center justify-between rounded-xl border border-red-300/15 bg-red-500/[.07] px-3 py-2 text-xs text-zinc-200"><span>{notice}</span><button type="button" onClick={() => setNotice("")} className="ml-3 text-zinc-500">×</button></div>}

      {view === "listen" && <div className="pt-5">
        <div className="relative overflow-hidden rounded-[28px] border border-red-300/15 bg-[radial-gradient(ellipse_at_85%_12%,rgba(220,38,38,.42),transparent_42%),linear-gradient(125deg,#260b0d,#10090a_54%,#080808)] p-6 sm:p-10">
          <div className="absolute -right-10 top-5 h-64 w-64 rounded-full border border-red-200/10 sm:right-12 sm:h-80 sm:w-80"><div className="absolute inset-8 rounded-full border border-red-200/10"><div className="absolute inset-8 rounded-full border border-red-200/10"/></div></div>
          <div className="relative max-w-xl"><p className="text-[9px] font-black tracking-[.34em] text-red-200">THE SOUND OF THE DISTRICT</p><h2 className="mt-5 text-5xl font-black leading-[.9] tracking-[-.065em] sm:text-7xl">Your music.<br/><span className="text-red-300">Your District.</span></h2><p className="mt-4 max-w-sm text-sm leading-6 text-zinc-300">Discover the roster, explore every release, and build the soundtrack to your District.</p><div className="mt-7 flex flex-wrap gap-3"><button type="button" onClick={() => setView("search")} className="rounded-full bg-red-600 px-6 py-3 text-xs font-black text-white hover:bg-red-500">⌕ &nbsp; FIND MUSIC</button><button type="button" onClick={() => setView("artists")} className="rounded-full border border-white/20 px-6 py-3 text-xs font-bold text-white hover:bg-white/10">EXPLORE ARTISTS</button></div></div>
        </div>

        <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <button onClick={() => setView("search")} className="rounded-2xl border border-white/10 bg-[#111] p-4 text-left"><p className="text-2xl font-black">{tracks.length}</p><p className="mt-1 text-xs text-zinc-500">Releases available</p></button>
          <button onClick={() => setView("artists")} className="rounded-2xl border border-white/10 bg-[#111] p-4 text-left"><p className="text-2xl font-black">{artists.length}</p><p className="mt-1 text-xs text-zinc-500">TMD artists</p></button>
          <button onClick={() => setView("library")} className="col-span-2 flex items-center justify-between rounded-2xl border border-red-300/15 bg-red-500/[.06] p-4 text-left sm:col-span-1"><div><p className="text-sm font-bold">Your Library</p><p className="mt-1 text-xs text-zinc-500">Favorites & playlists</p></div><span className="text-xl text-red-300">♫</span></button>
        </div>

        <section className="mt-9"><SectionTitle eyebrow="THE ROSTER" title="Artists to know" action="See all" onAction={() => setView("artists")}/><ArtistRail artists={artists.slice(0,8)} onSelect={openArtist}/></section>
        <section className="mt-9"><SectionTitle eyebrow="IN THE DISTRICT" title="Recently released" action="Browse" onAction={() => setView("search")}/>{tracks.length ? <TrackList tracks={tracks.slice(0,8)} favorites={favorites} onPlay={playList} onFavorite={toggleFavorite} onAdd={setAddingTrack}/> : <EmptyCatalog title="The first releases are on the way" detail="Approved music will appear here as artists release it. The listening platform is ready for the catalog."/>}</section>
      </div>}

      {view === "search" && <div className="pt-6">
        <p className="text-[9px] font-black tracking-[.3em] text-red-300">DISCOVER</p><h2 className="mt-2 text-3xl font-black">Find your sound.</h2>
        <div className="mt-5 flex items-center gap-3 rounded-2xl border border-white/10 bg-[#121212] px-4 py-4 focus-within:border-red-400/50"><span className="text-xl text-zinc-500">⌕</span><input autoFocus value={query} onChange={event=>setQuery(event.target.value)} placeholder="Artists, songs, releases..." className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-zinc-600"/>{query && <button onClick={()=>setQuery("")} className="text-zinc-500">×</button>}</div>
        <section className="mt-7"><SectionTitle eyebrow="ARTISTS" title={query ? "Matching artists" : "Browse artists"}/>{artists.filter(a=>!query || a.name.toLowerCase().includes(query.toLowerCase())).length ? <ArtistRail artists={artists.filter(a=>!query || a.name.toLowerCase().includes(query.toLowerCase()))} onSelect={openArtist}/> : <p className="py-4 text-sm text-zinc-500">No artists match that search.</p>}</section>
        <section className="mt-7"><SectionTitle eyebrow="RELEASES" title={query ? "Matching music" : "All releases"}/>{filteredTracks.length ? <TrackList tracks={filteredTracks} favorites={favorites} onPlay={playList} onFavorite={toggleFavorite} onAdd={setAddingTrack}/> : <EmptyCatalog title={tracks.length ? "No matching releases" : "The catalog is warming up"} detail={tracks.length ? "Try another artist or title." : "When an approved release goes live, you will be able to search and play it here."}/>}</section>
      </div>}

      {view === "library" && <div className="pt-6">
        <p className="text-[9px] font-black tracking-[.3em] text-red-300">YOUR SPACE</p><h2 className="mt-2 text-3xl font-black">Your Library</h2><p className="mt-2 text-sm text-zinc-500">Keep the music you love close.</p>
        {!userId && <div className="mt-5 rounded-2xl border border-white/10 bg-[#111] p-4"><p className="text-sm font-bold">Sign in to build your library</p><p className="mt-1 text-xs text-zinc-500">Save favorites and create playlists that stay with your account.</p><a href="/join?mode=login&next=%2Fmusic" className="mt-3 inline-flex rounded-full bg-red-600 px-5 py-2.5 text-xs font-black">SIGN IN</a></div>}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button onClick={()=>setView("favorites")} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-gradient-to-br from-[#361316] to-[#111] p-4 text-left"><span className="grid h-14 w-14 place-items-center rounded-xl bg-red-600 text-2xl">♥</span><span><strong className="block text-sm">Favorite Songs</strong><span className="mt-1 block text-xs text-zinc-400">{favoriteTracks.length} saved</span></span></button>
          <div className="rounded-2xl border border-white/10 bg-[#111] p-4"><div className="flex items-center gap-3"><span className="grid h-14 w-14 place-items-center rounded-xl bg-white/10 text-2xl">＋</span><div className="min-w-0 flex-1"><strong className="block text-sm">Create a playlist</strong><span className="mt-1 block text-xs text-zinc-500">Make it yours</span></div></div><form onSubmit={event=>{event.preventDefault();void createPlaylist();}} className="mt-3 flex gap-2"><input value={playlistName} onChange={event=>setPlaylistName(event.target.value)} maxLength={60} placeholder="Playlist name" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black px-3 py-2 text-xs outline-none focus:border-red-400/50"/><button disabled={!playlistName.trim()||busy||!userId} className="rounded-xl bg-red-600 px-3 py-2 text-xs font-black disabled:opacity-40">{busy?"…":"Create"}</button></form></div>
        </div>
        <section className="mt-8"><SectionTitle eyebrow="MADE BY YOU" title="Playlists"/>{playlists.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{playlists.map((list,index)=><button key={list.id} onClick={()=>openPlaylist(list)} className="rounded-2xl border border-white/10 bg-[#111] p-3 text-left"><div className={"grid aspect-square place-items-center rounded-xl bg-gradient-to-br "+art[index%art.length]}><span className="text-4xl">♫</span></div><p className="mt-3 truncate text-sm font-bold">{list.name}</p><p className="mt-1 text-xs text-zinc-500">{(playlistTrackIds[list.id]||[]).length} songs</p></button>)}</div> : <EmptyCatalog title="Your playlists live here" detail="Create a playlist above and add TMD releases as you discover them."/>}</section>
      </div>}

      {view === "favorites" && <div className="pt-6"><button onClick={()=>setView("library")} className="text-xs font-bold text-zinc-500">← YOUR LIBRARY</button><div className="mt-5 flex items-end gap-4 rounded-2xl bg-gradient-to-br from-[#42151a] to-[#111] p-5"><div className="grid h-20 w-20 place-items-center rounded-xl bg-red-600 text-3xl">♥</div><div><p className="text-[9px] font-black tracking-[.3em] text-red-200">YOUR COLLECTION</p><h2 className="mt-1 text-2xl font-black">Favorite Songs</h2><p className="mt-1 text-xs text-zinc-400">{favoriteTracks.length} tracks</p></div></div>{favoriteTracks.length?<div className="mt-5"><TrackList tracks={favoriteTracks} favorites={favorites} onPlay={playList} onFavorite={toggleFavorite} onAdd={setAddingTrack}/></div>:<EmptyCatalog title="Your favorites will show up here" detail="Tap the heart on any release to save it to your library."/ >}</div>}

      {view === "artists" && <div className="pt-6"><p className="text-[9px] font-black tracking-[.3em] text-red-300">TMD MUSIC ROSTER</p><h2 className="mt-2 text-3xl font-black">Artists</h2><p className="mt-2 text-sm text-zinc-500">Explore artist profiles and everything they release on TMD.</p><div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{artists.map((artist,index)=><ArtistCard key={artist.id} artist={artist} index={index} onClick={()=>openArtist(artist)}/>)}</div>{!artists.length&&<EmptyCatalog title="The roster is growing" detail="Approved TMD artists will appear here."/ >}</div>}

      {view === "artist" && selectedArtist && <div className="pt-6"><button onClick={()=>setView("artists")} className="text-xs font-bold text-zinc-500">← ALL ARTISTS</button><div className="relative mt-5 overflow-hidden rounded-[26px] border border-white/10 bg-[#111]">{selectedArtist.coverUrl&&<img src={selectedArtist.coverUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25"/>}<div className="absolute inset-0 bg-gradient-to-t from-[#101010] via-[#101010]/75 to-black/10"/><div className="relative flex items-end gap-4 p-5 sm:p-8"><Avatar artist={selectedArtist} size="h-24 w-24"/><div className="min-w-0"><p className="text-[9px] font-black tracking-[.3em] text-red-300">TMD ARTIST</p><h2 className="mt-1 flex min-w-0 items-center gap-2 text-3xl font-black sm:text-4xl"><span className="truncate">{selectedArtist.name}</span><VerifiedBadge className="h-5 w-5" label="Verified TMD artist" /></h2><p className="mt-1 text-xs text-zinc-400">{artistTracks.length} releases on TMD Music</p></div></div></div><section className="mt-7"><SectionTitle eyebrow="DISCOGRAPHY" title="Releases"/>{artistTracks.length?<TrackList tracks={artistTracks} favorites={favorites} onPlay={playList} onFavorite={toggleFavorite} onAdd={setAddingTrack}/>:<EmptyCatalog title="Releases are coming" detail="This artist's approved TMD releases will appear here as they are published."/ >}</section></div>}

      {view === "playlist" && selectedPlaylist && <div className="pt-6"><button onClick={()=>setView("library")} className="text-xs font-bold text-zinc-500">← YOUR LIBRARY</button><div className="mt-5 flex items-end gap-4 rounded-2xl bg-gradient-to-br from-[#42151a] to-[#111] p-5"><div className="grid h-20 w-20 place-items-center rounded-xl bg-[#241012] text-3xl">♫</div><div className="min-w-0 flex-1"><p className="text-[9px] font-black tracking-[.3em] text-red-200">YOUR PLAYLIST</p><h2 className="mt-1 truncate text-2xl font-black">{selectedPlaylist.name}</h2><p className="mt-1 text-xs text-zinc-400">{currentPlaylistTracks.length} songs</p></div><button onClick={()=>void deletePlaylist(selectedPlaylist)} className="rounded-full border border-white/15 px-3 py-2 text-[10px] font-bold text-zinc-300">Delete</button></div>{currentPlaylistTracks.length?<div className="mt-5"><button onClick={()=>playList(currentPlaylistTracks)} className="mb-3 rounded-full bg-red-600 px-5 py-3 text-xs font-black">▶ PLAY PLAYLIST</button><TrackList tracks={currentPlaylistTracks} favorites={favorites} onPlay={playList} onFavorite={toggleFavorite} onAdd={setAddingTrack} onRemove={track=>void removeFromPlaylist(selectedPlaylist,track)}/></div>:<EmptyCatalog title="This playlist is ready for music" detail="Find releases in Search, then use the plus button to add them here."/ >}</div>}

      {addingTrack && <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/75 p-3 sm:items-center"><div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#151515] p-5 shadow-2xl"><div className="flex items-center justify-between"><div><p className="text-[9px] font-black tracking-[.25em] text-red-300">ADD TO PLAYLIST</p><h3 className="mt-1 text-lg font-black">{addingTrack.title}</h3><p className="text-xs text-zinc-500">{addingTrack.artist}</p></div><button onClick={()=>setAddingTrack(null)} className="rounded-full border border-white/10 px-3 py-2 text-sm">×</button></div><div className="mt-4 max-h-64 space-y-2 overflow-y-auto">{playlists.map(list=><button key={list.id} onClick={()=>void addToPlaylist(list,addingTrack)} className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[.03] px-4 py-3 text-left text-sm"><span>{list.name}</span><span className="text-red-300">＋</span></button>)}</div>{!playlists.length&&<p className="py-5 text-center text-sm text-zinc-500">Create a playlist in Your Library first.</p>}<button onClick={()=>{setAddingTrack(null);setView("library");}} className="mt-3 w-full rounded-xl border border-white/10 py-3 text-xs font-bold">GO TO YOUR LIBRARY</button></div></div>}
    </section>
  );
}

function SectionTitle({eyebrow,title,action,onAction}:{eyebrow:string;title:string;action?:string;onAction?:()=>void}) {
  return <div className="mb-4 flex items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.26em] text-red-300">{eyebrow}</p><h3 className="mt-1 text-xl font-black">{title}</h3></div>{action&&onAction&&<button onClick={onAction} className="text-xs font-bold text-zinc-400">{action} →</button>}</div>;
}
function ArtistRail({artists,onSelect}:{artists:Artist[];onSelect:(artist:Artist)=>void}) {
  return <div className="flex gap-4 overflow-x-auto pb-3">{artists.map(artist=><button key={artist.id} onClick={()=>onSelect(artist)} className="flex w-[88px] shrink-0 flex-col items-center text-center"><Avatar artist={artist} size="h-[76px] w-[76px]"/><span className="mt-2 w-full truncate text-xs font-bold">{artist.name}</span><span className="mt-1 text-[10px] text-zinc-500">Artist</span></button>)}</div>;
}
function Avatar({artist,size}:{artist:Artist;size:string}) {
  return <span className={"grid shrink-0 place-items-center overflow-hidden rounded-full border border-red-300/25 bg-gradient-to-br from-[#792126] to-[#151515] "+size}>{artist.photoUrl?<img src={artist.photoUrl} alt={artist.name} className="h-full w-full object-cover"/>:null}</span>;
}
function ArtistCard({artist,index,onClick}:{artist:Artist;index:number;onClick:()=>void}) {
  return <button onClick={onClick} className="group rounded-[22px] border border-white/10 bg-[#101010] p-3 text-left transition hover:border-red-300/35"><div className={"relative grid aspect-square place-items-center overflow-hidden rounded-[17px] bg-gradient-to-br "+art[index%art.length]}>{artist.photoUrl?<img src={artist.photoUrl} alt={artist.name} className="h-full w-full object-cover"/>:null}<span className="absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-full bg-red-600 text-sm opacity-0 transition group-hover:opacity-100">→</span></div><p className="mt-3 truncate text-sm font-black">{artist.name}</p><p className="mt-1 text-xs text-zinc-500">View artist & releases</p></button>;
}
function TrackList({tracks,favorites,onPlay,onFavorite,onAdd,onRemove}:{tracks:CatalogTrack[];favorites:string[];onPlay:(list:CatalogTrack[],track?:CatalogTrack)=>void;onFavorite:(track:CatalogTrack)=>void;onAdd:(track:CatalogTrack)=>void;onRemove?:(track:CatalogTrack)=>void}) {
  return <div className="divide-y divide-white/[.07]">{tracks.map((track,index)=><div key={track.id} className="flex items-center gap-3 py-3"><button onClick={()=>onPlay(tracks,track)} aria-label={"Play "+track.title} className={"grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br "+art[index%art.length]}>{track.artworkUrl?<img src={track.artworkUrl} alt="" className="h-full w-full object-cover"/>:<span className="text-xs font-black">TMD</span>}</button><button onClick={()=>onPlay(tracks,track)} className="min-w-0 flex-1 text-left"><span className="block truncate text-sm font-bold">{track.title}</span><span className="mt-1 block truncate text-xs text-zinc-500">{track.artist}</span></button><button onClick={()=>onFavorite(track)} aria-label={favorites.includes(track.id)?"Remove favorite":"Add to favorites"} className={"grid h-9 w-9 place-items-center rounded-full text-lg "+(favorites.includes(track.id)?"text-red-400":"text-zinc-500 hover:text-white")}>{favorites.includes(track.id)?"♥":"♡"}</button><button onClick={()=>onAdd(track)} aria-label="Add to playlist" className="grid h-9 w-9 place-items-center rounded-full text-xl text-zinc-400 hover:bg-white/10">＋</button>{onRemove&&<button onClick={()=>onRemove(track)} aria-label="Remove from playlist" className="grid h-9 w-9 place-items-center rounded-full text-sm text-zinc-500 hover:text-red-300">×</button>}<button onClick={()=>onPlay(tracks,track)} aria-label="Play" className="grid h-9 w-9 place-items-center rounded-full bg-white/[.06] text-xs">▶</button></div>)}</div>;
}
function EmptyCatalog({title,detail}:{title:string;detail:string}) {
  return <div className="rounded-2xl border border-white/10 bg-[#101010] px-5 py-8 text-center"><div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-red-500/10 text-xl text-red-300">♫</div><p className="mt-4 text-sm font-bold">{title}</p><p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-zinc-500">{detail}</p></div>;
}
