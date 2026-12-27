"use client";

import { useEffect, useRef, useState } from "react";

type Episode = { id: string; episode_number: number; title: string; synopsis: string | null; thumbnail_url: string | null; video_url: string | null; runtime_seconds?: number | null };

function youtubeEmbed(url: string) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtu.be")) return "https://www.youtube-nocookie.com/embed/" + parsed.pathname.slice(1);
    if (parsed.hostname.includes("vimeo.com")) { const id = parsed.pathname.split("/").filter(Boolean).pop(); if (id && /^\d+$/.test(id)) return "https://player.vimeo.com/video/" + id; }
    if (parsed.hostname.includes("youtube.com")) {
      const id = parsed.searchParams.get("v");
      if (id) return "https://www.youtube-nocookie.com/embed/" + id;
      if (parsed.pathname.startsWith("/embed/")) return "https://www.youtube-nocookie.com" + parsed.pathname;
    }
  } catch { return null; }
  return null;
}

export default function SeriesEpisodePlayer({ episode }: { episode: Episode }) {
  const [open, setOpen] = useState(false);
  const [resumeAt, setResumeAt] = useState(0);
  const [playbackSessionToken, setPlaybackSessionToken] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const storageKey = "tmd-series-progress-" + episode.id;
  const embed = episode.video_url ? youtubeEmbed(episode.video_url) : null;

  useEffect(() => {
    try { setResumeAt(Number(localStorage.getItem(storageKey) || 0)); } catch { /* storage may be unavailable */ }
  }, [storageKey]);

  useEffect(() => {
    if (!open || embed || !episode.video_url) {
      setPlaybackSessionToken(null);
      return;
    }
    let cancelled = false;
    void fetch("/api/monetization/playback/start", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contentType: "episode", contentId: episode.id }),
    }).then(async response => {
      if (!response.ok) return null;
      return response.json();
    }).then(result => {
      if (!cancelled && result?.tracking && typeof result.sessionToken === "string") setPlaybackSessionToken(result.sessionToken);
    }).catch(() => undefined);
    return () => { cancelled = true; setPlaybackSessionToken(null); };
  }, [open, embed, episode.id, episode.video_url]);

  useEffect(() => {
    if (!open || !playbackSessionToken) return;
    const timer = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || video.paused || video.ended) return;
      void fetch("/api/monetization/playback/heartbeat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: playbackSessionToken, mediaPositionSeconds: video.currentTime || 0 }),
      }).catch(() => undefined);
    }, 15000);
    return () => window.clearInterval(timer);
  }, [open, playbackSessionToken]);

  function saveProgress(event: React.SyntheticEvent<HTMLVideoElement>) {
    const video = event.currentTarget;
    if (!Number.isFinite(video.currentTime) || video.currentTime < 1) return;
    try {
      if (video.duration && video.currentTime >= video.duration - 10) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, String(Math.floor(video.currentTime)));
    } catch { /* storage may be unavailable */ }
  }

  return (
    <article className="overflow-hidden rounded-2xl border border-white/10 bg-[#101010]">
      {episode.thumbnail_url && <img src={episode.thumbnail_url} alt="" className="aspect-video w-full object-cover" />}
      <div className="p-4">
        <div className="flex items-center justify-between gap-3"><p className="text-[9px] font-black tracking-[.2em] text-red-300">EPISODE {String(episode.episode_number).padStart(2, "0")}</p>{resumeAt > 0 && <span className="text-[9px] text-zinc-500">RESUME AVAILABLE</span>}</div>
        <h4 className="mt-2 text-lg font-black">{episode.title}</h4>
        {episode.synopsis && <p className="mt-2 text-sm leading-6 text-zinc-400">{episode.synopsis}</p>}
        {episode.runtime_seconds ? <p className="mt-2 text-[10px] text-zinc-600">{Math.floor(episode.runtime_seconds / 60)} MIN</p> : null}
        {episode.video_url ? <button type="button" onClick={() => setOpen(value => !value)} className="mt-4 rounded-full bg-red-600 px-5 py-3 text-xs font-black text-white">{open ? "Close episode" : resumeAt > 0 ? "Resume episode" : "Watch episode"} {open ? "−" : "▶"}</button> : <p className="mt-4 text-xs text-zinc-600">Episode video is not attached yet.</p>}
      </div>
      {open && episode.video_url && <div className="border-t border-white/10 bg-black p-2">
        {embed ? <iframe src={embed} title={episode.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen className="aspect-video w-full rounded-xl" /> : <video ref={videoRef} key={episode.id} src={episode.video_url} controls playsInline preload="metadata" poster={episode.thumbnail_url || undefined} onTimeUpdate={saveProgress} onLoadedMetadata={event => { if (resumeAt > 0 && event.currentTarget.duration > resumeAt) event.currentTarget.currentTime = resumeAt; }} className="aspect-video w-full rounded-xl bg-black" />}
      </div>}
    </article>
  );
}
