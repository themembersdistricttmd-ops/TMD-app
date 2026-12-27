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
  const [playbackSessionToken, setPlaybackSessionToken] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  const beginPlaybackTracking = useCallback(async (trackId: string) => {
    setPlaybackSessionToken(null);
    try {
      const response = await fetch("/api/monetization/playback/start", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentType: "music", contentId: trackId }),
      });
      if (!response.ok) return;
      const result = await response.json();
      if (result.tracking && typeof result.sessionToken === "string") setPlaybackSessionToken(result.sessionToken);
    } catch { /* Playback must continue if monetization tracking is unavailable. */ }
  }, []);

  const playTrack = useCallback((nextTrack: TMDTrack, nextQueue?: TMDTrack[]) => {
    const list = nextQueue?.length ? nextQueue : [nextTrack];
    const index = Math.max(0, list.findIndex(item => item.id === nextTrack.id));
    setQueue(list);
    setQueueIndex(index);
    setTrack(nextTrack);
    setCurrentTime(0);
    setPlaying(true);
    void beginPlaybackTracking(nextTrack.id);
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.src = nextTrack.src;
      audio.currentTime = 0;
      void audio.play().catch(() => setPlaying(false));
    }
  }, [beginPlaybackTracking]);

  const playAt = useCallback((index: number) => {
    const item = queue[index];
    if (!item) return;
    setQueueIndex(index);
    setTrack(item);
    setCurrentTime(0);
    setPlaying(true);
    void beginPlaybackTracking(item.id);
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.src = item.src;
      audio.currentTime = 0;
      void audio.play().catch(() => setPlaying(false));
    }
  }, [beginPlaybackTracking, queue]);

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
    if (!playing || !playbackSessionToken) return;
    const sendHeartbeat = () => {
      const audio = audioRef.current;
      if (!audio || audio.paused) return;
      void fetch("/api/monetization/playback/heartbeat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: playbackSessionToken, mediaPositionSeconds: audio.currentTime || 0 }),
      }).catch(() => undefined);
    };
    const timer = window.setInterval(sendHeartbeat, 15000);
    return () => window.clearInterval(timer);
  }, [playing, playbackSessionToken]);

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

  const value = useMemo(() => ({ track, queue, playing, currentTime, duration, playTrack, toggle, next, previous, seek }), [track, queue, playing, currentTime, duration, playTrack, toggle, next, previous, seek]);

  return (
    <PlayerContext.Provider value={value}>
      {children}
      <audio ref={audioRef} preload="metadata" />
      {track && (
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
        <div className="fixed inset-0 z-[90] flex flex-col overflow-y-auto bg-[#070707] px-5 pb-10 pt-8 text-white">
          <div className="mx-auto flex w-full max-w-xl items-center justify-between"><span className="text-[9px] font-black tracking-[.3em] text-red-300">TMD MUSIC · NOW PLAYING</span><button type="button" onClick={() => setExpanded(false)} className="rounded-full border border-white/15 px-4 py-2 text-xs font-bold">Minimize ×</button></div>
          <div className="mx-auto my-auto w-full max-w-xl py-8">
            <div className="mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-[28px] bg-[radial-gradient(circle_at_30%_20%,#7f1d1d,#171717_70%)] shadow-2xl shadow-red-950/30">{track.artworkUrl ? <img src={track.artworkUrl} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full flex-col justify-between p-8"><span className="text-xs font-black tracking-[.35em] text-white/60">THE MEMBERS DISTRICT</span><span className="text-7xl font-black tracking-[-.1em]">TMD<span className="text-red-500">.</span></span><span className="text-xs font-bold tracking-[.3em] text-white/60">OFFICIAL MUSIC</span></div>}</div>
            <div className="mt-8"><h2 className="text-2xl font-black">{track.title}</h2><p className="mt-1 text-sm text-zinc-400">{track.artist}</p></div>
            <div className="mt-6 flex items-center gap-3 text-[10px] tabular-nums text-zinc-500"><span>{formatTime(currentTime)}</span><input aria-label="Track progress" type="range" min={0} max={duration || 0} step={0.1} value={Math.min(currentTime, duration || 0)} onChange={event => seek(Number(event.target.value))} className="h-1 min-w-0 flex-1 accent-red-500" /><span>{formatTime(duration)}</span></div>
            <div className="mt-6 flex items-center justify-center gap-8"><button type="button" onClick={previous} aria-label="Previous track" className="text-2xl text-zinc-300">|◀</button><button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"} className="h-16 w-16 rounded-full bg-red-500 text-2xl font-black">{playing ? "Ⅱ" : "▶"}</button><button type="button" onClick={next} aria-label="Next track" className="text-2xl text-zinc-300">▶|</button></div>
            {queue.length > 1 && <section className="mt-10 border-t border-white/10 pt-5"><p className="text-[9px] font-black tracking-[.25em] text-red-300">UP NEXT</p><div className="mt-3 space-y-2">{queue.map(item => <button key={item.id} type="button" onClick={() => playTrack(item, queue)} className={"flex w-full items-center justify-between rounded-xl px-3 py-3 text-left " + (item.id === track.id ? "bg-red-500/10 text-white" : "bg-white/[.03] text-zinc-400")}><span className="truncate text-sm font-semibold">{item.title}</span><span className="ml-3 text-xs">{item.artist}</span></button>)}</div></section>}
          </div>
        </div>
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
