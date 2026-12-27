"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

export type TMDTrack = {
  id: string;
  title: string;
  artist: string;
  src: string;
  artworkUrl?: string | null;
};

type PlayerContextValue = {
  track: TMDTrack | null;
  queue: TMDTrack[];
  playing: boolean;
  currentTime: number;
  duration: number;
  playTrack: (track: TMDTrack, queue?: TMDTrack[]) => void;
  openPlayer: () => void;
  toggle: () => void;
  next: () => void;
  previous: () => void;
  seek: (time: number) => void;
};

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function TMDMusicPlayerProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [track, setTrack] = useState<TMDTrack | null>(null);
  const [queue, setQueue] = useState<TMDTrack[]>([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const openPlayer = useCallback(() => setExpanded(true), []);

  useEffect(() => {
    if (!expanded) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [expanded]);

  const playTrack = useCallback((nextTrack: TMDTrack, nextQueue?: TMDTrack[]) => {
    const list = nextQueue?.length ? nextQueue : [nextTrack];
    const index = Math.max(0, list.findIndex(item => item.id === nextTrack.id));
    setQueue(list);
    setQueueIndex(index);
    setTrack(nextTrack);
    setCurrentTime(0);
    setPlaying(true);
    // Open the full player immediately when a release is selected.
    setExpanded(true);
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.src = nextTrack.src;
      audio.currentTime = 0;
      void audio.play().catch(() => setPlaying(false));
    }
  }, []);

  const playAt = useCallback((index: number) => {
    const item = queue[index];
    if (!item) return;
    setQueueIndex(index);
    setTrack(item);
    setCurrentTime(0);
    setPlaying(true);
    setExpanded(true);
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.src = item.src;
      audio.currentTime = 0;
      void audio.play().catch(() => setPlaying(false));
    }
  }, [queue]);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    if (audio.paused) {
      void audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    } else {
      audio.pause();
      setPlaying(false);
    }
  }, [track]);

  const next = useCallback(() => {
    if (queueIndex + 1 < queue.length) playAt(queueIndex + 1);
    else {
      audioRef.current?.pause();
      setPlaying(false);
    }
  }, [playAt, queue.length, queueIndex]);

  const previous = useCallback(() => {
    if (audioRef.current && audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
    } else if (queueIndex > 0) playAt(queueIndex - 1);
  }, [playAt, queueIndex]);

  const seek = useCallback((time: number) => {
    if (!audioRef.current || !Number.isFinite(time)) return;
    audioRef.current.currentTime = time;
    setCurrentTime(time);
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const update = () => setCurrentTime(audio.currentTime || 0);
    const loaded = () => setDuration(audio.duration || 0);
    const ended = () => next();
    audio.addEventListener("timeupdate", update);
    audio.addEventListener("loadedmetadata", loaded);
    audio.addEventListener("ended", ended);
    return () => {
      audio.removeEventListener("timeupdate", update);
      audio.removeEventListener("loadedmetadata", loaded);
      audio.removeEventListener("ended", ended);
    };
  }, [next]);

  useEffect(() => {
    if (!track || typeof navigator === "undefined" || !("mediaSession" in navigator) || typeof MediaMetadata === "undefined") return;
    const session = navigator.mediaSession;
    session.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      album: "TMD Music",
      artwork: track.artworkUrl ? [{ src: track.artworkUrl, sizes: "512x512", type: "image/jpeg" }] : [],
    });
    session.playbackState = playing ? "playing" : "paused";
    session.setActionHandler("play", () => toggle());
    session.setActionHandler("pause", () => toggle());
    session.setActionHandler("previoustrack", () => previous());
    session.setActionHandler("nexttrack", () => next());
    session.setActionHandler("seekto", details => {
      if (typeof details.seekTime === "number") seek(details.seekTime);
    });
    return () => {
      session.setActionHandler("play", null);
      session.setActionHandler("pause", null);
      session.setActionHandler("previoustrack", null);
      session.setActionHandler("nexttrack", null);
      session.setActionHandler("seekto", null);
    };
  }, [track, playing, toggle, previous, next, seek]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator) || !duration || !Number.isFinite(duration)) return;
    try {
      navigator.mediaSession.setPositionState({ duration, playbackRate: 1, position: Math.min(currentTime, duration) });
    } catch { /* Position state is optional across browsers. */ }
  }, [currentTime, duration]);

  const value = useMemo(() => ({ track, queue, playing, currentTime, duration, playTrack, openPlayer, toggle, next, previous, seek }), [track, queue, playing, currentTime, duration, playTrack, openPlayer, toggle, next, previous, seek]);

  return (
    <PlayerContext.Provider value={value}>
      {children}
      <audio ref={audioRef} preload="metadata" />
      {track && !expanded && (
        <aside aria-label="TMD music player" className="fixed bottom-[76px] left-2 right-2 z-[70] mx-auto max-w-3xl rounded-2xl border border-white/10 bg-[#111]/95 p-3 shadow-2xl shadow-black/60 backdrop-blur-xl sm:bottom-5 sm:left-auto sm:right-5 sm:w-[390px]">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setExpanded(true)} aria-label="Expand now playing" className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[radial-gradient(circle_at_30%_20%,#7f1d1d,#171717_70%)]">
              {track.artworkUrl ? <img src={track.artworkUrl} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-sm font-black tracking-tighter">TMD</div>}
            </button>
            <button type="button" onClick={() => setExpanded(true)} className="min-w-0 flex-1 text-left">
              <p className="truncate text-sm font-bold text-white">{track.title}</p>
              <p className="truncate text-xs text-zinc-400">{track.artist}</p>
            </button>
            <button type="button" onClick={previous} aria-label="Previous track" className="rounded-full p-2 text-zinc-300 hover:bg-white/10">|◀</button>
            <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"} className="h-10 w-10 rounded-full bg-red-500 text-lg font-black text-white">{playing ? "Ⅱ" : "▶"}</button>
            <button type="button" onClick={next} aria-label="Next track" className="rounded-full p-2 text-zinc-300 hover:bg-white/10">▶|</button>
          </div>
          <div className="mt-2 flex items-center gap-2 text-[9px] tabular-nums text-zinc-500">
            <span>{formatTime(currentTime)}</span>
            <input aria-label="Track progress" type="range" min={0} max={duration || 0} step={0.1} value={Math.min(currentTime, duration || 0)} onChange={event => seek(Number(event.target.value))} className="h-1 min-w-0 flex-1 accent-red-500" />
            <span>{formatTime(duration)}</span>
          </div>
          {queue.length > 1 && <p className="mt-1 truncate text-[9px] text-zinc-600">UP NEXT · {queue[(queueIndex + 1) % queue.length]?.title || "End of queue"}</p>}
        </aside>
      )}
      {expanded && track && (
        <div role="dialog" aria-modal="true" aria-label="Now playing" className="fixed inset-0 z-[2147483647] h-[100dvh] w-screen overflow-hidden overscroll-none bg-[#080808] text-white">
          {track.artworkUrl ? <img src={track.artworkUrl} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <div className="absolute inset-0 bg-[radial-gradient(circle_at_35%_25%,#7f1d1d,#171717_48%,#050505_100%)]" />}
          <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/5 to-black/95" />
          <div className="absolute inset-0 flex flex-col justify-between px-5" style={{ paddingTop: "max(16px, env(safe-area-inset-top))", paddingBottom: "max(18px, env(safe-area-inset-bottom))" }}>
            <header className="flex items-center justify-between">
              <button type="button" onClick={() => setExpanded(false)} aria-label="Minimize player" className="grid h-11 w-11 place-items-center rounded-full bg-black/25 text-2xl text-white backdrop-blur-md">⌄</button>
              <div className="rounded-full bg-black/25 px-4 py-2 text-center backdrop-blur-md"><p className="text-[9px] font-black tracking-[.25em] text-white/70">PLAYING FROM</p><p className="text-xs font-bold">TMD MUSIC</p></div>
              <button type="button" onClick={() => setQueueOpen(true)} aria-label="Open queue" className="grid h-11 w-11 place-items-center rounded-full bg-black/25 text-xl text-white backdrop-blur-md">☷</button>
            </header>

            <main className="mx-auto w-full max-w-xl">
              <section className="mb-5 flex min-w-0 items-end justify-between gap-4">
                <div className="min-w-0"><h2 className="truncate text-2xl font-black tracking-tight drop-shadow-lg">{track.title}</h2><p className="mt-1 truncate text-base font-medium text-white/75 drop-shadow">{track.artist}</p></div>
                <span className="shrink-0 text-2xl text-white/80" aria-hidden="true">＋</span>
              </section>
              <section>
                <input aria-label="Track progress" type="range" min={0} max={duration || 0} step={0.1} value={Math.min(currentTime, duration || 0)} onChange={event => seek(Number(event.target.value))} className="h-1 w-full accent-red-500" />
                <div className="mt-2 flex justify-between text-[10px] font-medium tabular-nums text-white/70"><span>{formatTime(currentTime)}</span><span>{formatTime(duration)}</span></div>
              </section>
              <section className="mt-5 flex items-center justify-between">
                <button type="button" onClick={() => setQueueOpen(true)} aria-label="Queue" className="w-10 text-xl text-white/70">☷</button>
                <button type="button" onClick={previous} aria-label="Previous track" className="text-3xl text-white">|◀</button>
                <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"} className="grid h-[68px] w-[68px] place-items-center rounded-full bg-white text-2xl font-black text-black shadow-xl">{playing ? "Ⅱ" : "▶"}</button>
                <button type="button" onClick={next} aria-label="Next track" className="text-3xl text-white">▶|</button>
                <span className="w-10 text-center text-xs text-white/60">{queueIndex + 1}/{queue.length}</span>
              </section>
            </main>
          </div>

          {queueOpen && (
            <div className="absolute inset-0 z-10 flex items-end bg-black/65" onClick={() => setQueueOpen(false)}>
              <section role="dialog" aria-label="Up next queue" className="max-h-[72%] w-full overflow-hidden rounded-t-3xl border-t border-white/10 bg-[#181818] px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-4" onClick={event => event.stopPropagation()}>
                <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/25" />
                <div className="mb-3 flex items-center justify-between"><h3 className="text-lg font-black">Up next</h3><button type="button" onClick={() => setQueueOpen(false)} className="rounded-full px-3 py-1 text-sm text-zinc-400">Done</button></div>
                <div className="max-h-[55vh] space-y-1 overflow-y-auto">
                  {queue.map((item, index) => <button key={item.id} type="button" onClick={() => { playTrack(item, queue); setQueueOpen(false); }} className={"flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left " + (item.id === track.id ? "bg-white/10" : "hover:bg-white/[.05]")}>
                    <span className="w-5 text-center text-xs text-zinc-500">{index + 1}</span>
                    <span className="h-11 w-11 shrink-0 overflow-hidden rounded bg-[#292929]">{item.artworkUrl ? <img src={item.artworkUrl} alt="" className="h-full w-full object-cover"/> : <span className="grid h-full place-items-center text-xs font-black">TMD</span>}</span>
                    <span className="min-w-0 flex-1"><span className={"block truncate text-sm font-bold " + (item.id === track.id ? "text-red-300" : "text-white")}>{item.title}</span><span className="mt-1 block truncate text-xs text-zinc-400">{item.artist}</span></span>
                    {item.id === track.id && <span className="text-xs text-red-300">NOW</span>}
                  </button>)}
                </div>
              </section>
            </div>
          )}
        </div>
      )}}
    </PlayerContext.Provider>
  );
}

export function useTMDMusicPlayer() {
  const value = useContext(PlayerContext);
  if (!value) throw new Error("useTMDMusicPlayer must be used inside TMDMusicPlayerProvider");
  return value;
}

function formatTime(value: number) {
  if (!Number.isFinite(value)) return "0:00";
  const minutes = Math.floor(value / 60);
  const seconds = Math.floor(value % 60).toString().padStart(2, "0");
  return minutes + ":" + seconds;
}
