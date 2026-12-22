import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import MusicCatalog from "./music-catalog";

export const dynamic = "force-dynamic";

export default async function MusicPage() {
  const db = await createClient();
  const { data, error } = await db
    .from("tmd_public_music_catalog")
    .select("release_id,title,artist_name,artist_id,created_at")
    .order("created_at", { ascending: false })
    .limit(250);

  const tracks = (data || []).map((row: { release_id: string; title: string; artist_name: string; artist_id: string; created_at: string }) => ({
    id: row.release_id,
    title: row.title,
    artist: row.artist_name,
    artistId: row.artist_id,
    src: "/api/releases/" + row.release_id,
    createdAt: row.created_at,
  }));

  return (
    <main className="min-h-screen bg-[#070707] px-4 pb-40 pt-6 text-white sm:px-6">
      <div className="mx-auto max-w-6xl">
        <header className="flex items-center justify-between border-b border-white/10 pb-4">
          <Link href="/" className="text-xs font-black tracking-[.22em] text-white">TMD <span className="text-red-300">MUSIC</span></Link>
          <Link href="/explore" className="rounded-full border border-white/10 px-4 py-2 text-[10px] font-bold text-zinc-300 transition hover:border-red-300/40 hover:text-white">Explore artists</Link>
        </header>

        <section className="mt-6 flex flex-col gap-3 border-b border-white/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[9px] font-black tracking-[.34em] text-red-300">THE MEMBERS DISTRICT · STREAMING</p>
            <h1 className="mt-2 text-4xl font-black tracking-[-.05em] sm:text-5xl">TMD <span className="text-red-300">Music.</span></h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-400">The District’s listening room. Discover approved releases, explore artists, and keep the music playing as you move through TMD.</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2 text-[9px] font-black tracking-[.14em] text-zinc-400">
            <span className="rounded-full border border-white/10 bg-white/[.03] px-3 py-2">FULL TRACKS</span>
            <span className="rounded-full border border-white/10 bg-white/[.03] px-3 py-2">CONTINUOUS PLAY</span>
          </div>
        </section>

        {error ? (
          <div className="mt-8 rounded-2xl border border-amber-300/20 bg-amber-300/[.05] p-5">
            <h2 className="font-bold text-amber-100">The streaming catalog needs attention</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-400">The approved-release catalog could not be loaded. No private submissions are exposed here. Please try again shortly.</p>
          </div>
        ) : <MusicCatalog tracks={tracks} />}

        <footer className="mt-14 border-t border-white/10 pt-6 text-xs text-zinc-600">
          <p>THE MEMBERS DISTRICT · A KILLA KEN FOLK EXPERIENCE</p>
          <p className="mt-2">Only approved TMD releases appear in the public listening catalog.</p>
        </footer>
      </div>
    </main>
  );
}
