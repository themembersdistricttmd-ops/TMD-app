"use client";

import { useMemo } from "react";
import { useTMDMusicPlayer, type TMDTrack } from "@/components/TMDMusicPlayer";

type CatalogTrack = TMDTrack & { artistId: string; createdAt: string };

export default function MusicCatalog({ tracks }: { tracks: CatalogTrack[] }) {
  const player = useTMDMusicPlayer();
  const queue = useMemo(() => tracks.map(({ id, title, artist, src, artworkUrl }) => ({ id, title, artist, src, artworkUrl })), [tracks]);
  if (!tracks.length) return <div className="mt-6 rounded-2xl border border-dashed border-white/10 bg-white/[.02] p-8"><p className="text-lg font-black">The next release starts here.</p><p className="mt-2 text-sm text-zinc-500">Approved TMD music will appear here when the catalog is ready.</p><LinkText /></div>;

  return (
    <div className="mt-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tracks.map((track, index) => {
          const active = player.track?.id === track.id;
          return (
            <article key={track.id} className={"group overflow-hidden rounded-2xl border bg-[#101010] transition " + (active ? "border-red-400/60" : "border-white/10 hover:border-white/25")}>
              <div className="relative aspect-square overflow-hidden bg-[radial-gradient(circle_at_28%_20%,#7f1d1d,#191919_62%,#090909)]">
                <div className="absolute inset-0 flex flex-col justify-between p-5"><span className="text-[9px] font-black tracking-[.3em] text-white/60">THE MEMBERS DISTRICT</span><span className="text-5xl font-black tracking-[-.08em] text-white/90">TMD<span className="text-red-500">.</span></span><span className="text-[9px] font-bold tracking-[.25em] text-white/60">OFFICIAL RELEASE · {String(index + 1).padStart(2, "0")}</span></div>
                <button type="button" onClick={() => player.playTrack(track, queue)} aria-label={"Play " + track.title} className="absolute bottom-4 right-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-500 text-lg font-black text-white shadow-xl transition hover:scale-105">{active && player.playing ? "Ⅱ" : "▶"}</button>
              </div>
              <div className="p-4"><p className="text-[9px] font-black tracking-[.2em] text-red-300">TMD RELEASE</p><h3 className="mt-2 truncate text-lg font-black">{track.title}</h3><p className="mt-1 text-sm text-zinc-400">{track.artist}</p><button type="button" onClick={() => player.playTrack(track, queue)} className="mt-4 text-xs font-bold text-zinc-300 hover:text-red-300">{active ? (player.playing ? "Now playing" : "Resume track") : "Play release"} →</button></div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function LinkText() {
  return <p className="mt-4 text-xs text-zinc-600">Check back as artists submit and TMD approves new music.</p>;
}
