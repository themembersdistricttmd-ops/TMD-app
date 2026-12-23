"use client";

import { useEffect, useState } from "react";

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
  const storageKey = "tmd-series-progress-" + episode.id;
  const embed = episode.video_url ? youtubeEmbed(episode.video_url) : null;

  useEffect(() => {
    try { setResumeAt(Number(localStorage.getItem(storageKey) || 0)); } catch { /* storage may be unavailable */ }
  }, [storageKey]);

  function saveProgress(event: React.SyntheticEvent<HTMLVideoElement>) {
    const video = event.currentTarget;
    if (!Number.isFinite(video.currentTime) || video.currentTime < 1) return;
    try {
      if (video.duration && video.currentTime >= video.duration - 10) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, String(Math.floor(video.currentTime)));
    } catch { /* storage may be unavailable */ }
  }

  return (
    <article className="group overflow-hidden rounded-2xl border border-white/10 bg-[#101010] transition duration-300 hover:-translate-y-1 hover:border-red-500/35 hover:bg-[#141010]">
      {episode.thumbnail_url ? <button type="button" onClick={() => setOpen(value => !value)} aria-label={(open ? "Close " : "Play ") + episode.title} className="group relative block w-full overflow-hidden bg-black text-left"><img src={episode.thumbnail_url} alt="" className="aspect-video w-full object-cover transition duration-500 group-hover:scale-[1.03]" /><span className="absolute inset-0 grid place-items-center bg-black/10 transition group-hover:bg-black/30"><span className="grid h-14 w-14 place-items-center rounded-full border border-white/50 bg-black/55 text-xl text-white shadow-xl">▶</span></span></button> : <div className="grid aspect-video place-items-center bg-[radial-gradient(circle_at_50%_35%,#421515,#111_65%)] text-4xl font-black text-red-300">TMD</div>}
      <div className="p-4">
        <div className="flex items-center justify-between gap-3"><p className="text-[9px] font-black tracking-[.2em] text-red-300">EPISODE {String(episode.episode_number).padStart(2, "0")}</p>{resumeAt > 0 && <span className="text-[9px] text-zinc-500">RESUME AVAILABLE</span>}</div>
        <h4 className="mt-2 text-lg font-black">{episode.title}</h4>
        {episode.synopsis && <p className="mt-2 text-sm leading-6 text-zinc-400">{episode.synopsis}</p>}
        {episode.runtime_seconds ? <p className="mt-2 text-[10px] text-zinc-600">{Math.floor(episode.runtime_seconds / 60)} MIN</p> : null}
        {episode.video_url ? <button type="button" onClick={() => setOpen(value => !value)} className="mt-4 rounded-full bg-red-600 px-5 py-3 text-xs font-black text-white shadow-[0_8px_25px_rgba(220,38,38,.2)] transition hover:bg-red-500">{open ? "Close episode" : resumeAt > 0 ? "Resume episode" : "Watch episode"} {open ? "−" : "▶"}</button> : <p className="mt-4 text-xs text-zinc-600">Episode video is not attached yet.</p>}
      </div>
      {open && episode.video_url && <div className="border-t border-white/10 bg-black p-2">
        {embed ? <iframe src={embed} title={episode.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen className="aspect-video w-full rounded-xl" /> : <video key={episode.id} src={episode.video_url} controls playsInline preload="metadata" poster={episode.thumbnail_url || undefined} onTimeUpdate={saveProgress} onLoadedMetadata={event => { if (resumeAt > 0 && event.currentTarget.duration > resumeAt) event.currentTarget.currentTime = resumeAt; }} className="aspect-video w-full rounded-xl bg-black" />}
      </div>}
    </article>
  );
}
