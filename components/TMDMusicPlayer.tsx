"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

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
    // Track selection starts playback in the compact Now Playing bar.
    setExpanded(false);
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
    setExpanded(false);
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
      {typeof document !== "undefined" && createPortal(
        <>
        {track && !expanded && (
        <aside
          aria-label="TMD MiniPlayer"
          className="fixed bottom-[calc(78px+env(safe-area-inset-bottom))] left-3 right-3 z-[9999] mx-auto max-w-3xl overflow-hidden rounded-2xl border border-white/10 bg-[#202020]/[.98] shadow-[0_8px_30px_rgba(0,0,0,.5)] backdrop-blur-2xl"
        >
          <div
            role="button"
            tabIndex={0}
            onClick={() => setExpanded(true)}
            onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setExpanded(true); } }}
            aria-label={`Open Now Playing: ${track.title} by ${track.artist}`}
            className="flex h-[66px] cursor-pointer items-center gap-3 px-3"
          >
            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-md bg-[#303030]">
              {track.artworkUrl ? <img src={track.artworkUrl} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-xs font-black tracking-tighter">TMD</div>}
            </div>
            <div className="min-w-0 flex-1 text-left">
              <p className="truncate text-[13px] font-semibold text-white">{track.title}</p>
              <p className="truncate text-xs text-white/60">{track.artist}</p>
            </div>
            <button type="button" onClick={event => { event.stopPropagation(); toggle(); }} aria-label={playing ? "Pause" : "Play"} className="grid h-10 w-9 shrink-0 place-items-center text-xl text-white">
              {playing ? "Ⅱ" : "▶"}
            </button>
            <button type="button" onClick={event => { event.stopPropagation(); next(); }} aria-label="Next track" className="grid h-10 w-9 shrink-0 place-items-center text-xl text-white">
              ▶|
            </button>
          </div>
          <div className="h-[2px] w-full bg-white/10">
            <div className="h-full bg-red-500 transition-[width] duration-300" style={{ width: duration > 0 ? `${Math.min(100, (currentTime / duration) * 100)}%` : "0%" }} />
          </div>
        </aside>
      )}
        {expanded && track && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Now Playing"
          onTouchStart={event => { (event.currentTarget as HTMLDivElement).dataset.touchY = String(event.touches[0]?.clientY ?? 0); }}
          onTouchEnd={event => {
            const startY = Number((event.currentTarget as HTMLDivElement).dataset.touchY || 0);
            if (event.changedTouches[0] && event.changedTouches[0].clientY - startY > 90) setExpanded(false);
          }}
          className="fixed inset-x-0 top-0 bottom-[calc(78px+env(safe-area-inset-bottom))] z-[9998] overflow-y-auto overscroll-contain bg-[#101010] text-white"
        >
          <div className="mx-auto flex min-h-full w-full max-w-xl flex-col px-5 pb-5 pt-[max(12px,env(safe-area-inset-top))]">
            <div className="flex h-8 items-center justify-center">
              <button type="button" onClick={() => setExpanded(false)} aria-label="Minimize Now Playing" className="h-1.5 w-10 rounded-full bg-white/35" />
            </div>

            <div className="flex flex-1 flex-col justify-center">
              <div className="mx-auto my-4 aspect-square w-full max-w-[min(78vw,390px)] overflow-hidden rounded-lg bg-[#242424] shadow-[0_18px_55px_rgba(0,0,0,.55)]">
                {track.artworkUrl ? <img src={track.artworkUrl} alt={`Cover art for ${track.title}`} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center bg-[radial-gradient(circle_at_35%_25%,#7f1d1d,#171717_55%,#080808)] text-4xl font-black tracking-tighter">TMD</div>}
              </div>

              <div className="mt-5 flex min-w-0 items-center gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-xl font-bold tracking-tight">{track.title}</h2>
                  <p className="mt-1 truncate text-sm text-white/60">{track.artist}</p>
                </div>
                <button type="button" aria-label="Open queue" onClick={() => setQueueOpen(true)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-xl text-white/75">☷</button>
              </div>

              <section className="mt-6">
                <input aria-label="Track progress" type="range" min={0} max={duration || 0} step={0.1} value={Math.min(currentTime, duration || 0)} onChange={event => seek(Number(event.target.value))} className="h-1 w-full accent-red-500" />
                <div className="mt-2 flex justify-between text-[11px] font-medium tabular-nums text-white/55"><span>{formatTime(currentTime)}</span><span>{formatTime(duration)}</span></div>
              </section>

              <section className="mt-5 flex items-center justify-between px-2">
                <button type="button" onClick={previous} aria-label="Previous track" className="grid h-14 w-14 place-items-center text-3xl text-white">|◀</button>
                <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"} className="grid h-[70px] w-[70px] place-items-center rounded-full bg-white text-2xl font-black text-black shadow-xl">{playing ? "Ⅱ" : "▶"}</button>
                <button type="button" onClick={next} aria-label="Next track" className="grid h-14 w-14 place-items-center text-3xl text-white">▶|</button>
              </section>
            </div>
          </div>

          {queueOpen && (
            <div className="absolute inset-0 z-10 flex items-end bg-black/65" onClick={() => setQueueOpen(false)}>
              <section role="dialog" aria-label="Up next queue" className="max-h-[72%] w-full overflow-hidden rounded-t-3xl border-t border-white/10 bg-[#181818] px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-4" onClick={event => event.stopPropagation()}>
                <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/25" />
                <div className="mb-3 flex items-center justify-between"><h3 className="text-lg font-black">Up Next</h3><button type="button" onClick={() => setQueueOpen(false)} className="rounded-full px-3 py-1 text-sm text-zinc-400">Done</button></div>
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
      )}
        </>,
        document.body
      )}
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
