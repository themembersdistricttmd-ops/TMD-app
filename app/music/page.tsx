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

        <section className="relative mt-6 overflow-hidden rounded-[30px] border border-red-300/20 bg-[radial-gradient(ellipse_at_82%_12%,rgba(220,38,38,.30),transparent_40%),linear-gradient(125deg,#241010,#090909_68%)] px-6 py-8 sm:px-10 sm:py-11">
          <div className="pointer-events-none absolute -right-14 -top-20 h-72 w-72 rounded-full border border-red-200/10" />
          <div className="relative max-w-2xl">
            <p className="text-[9px] font-black tracking-[.34em] text-red-200">THE MEMBERS DISTRICT · STREAMING</p>
            <h1 className="mt-4 text-5xl font-black leading-[.95] tracking-[-.06em] sm:text-7xl">THE SOUND<br/><span className="text-red-300">LIVES HERE.</span></h1>
            <p className="mt-4 max-w-lg text-sm leading-6 text-zinc-300">A real listening destination inside The Members District. Discover approved releases, explore the roster, and keep the music playing while you move through the app.</p>
            <div className="mt-6 flex flex-wrap gap-2 text-[9px] font-black tracking-[.16em] text-zinc-300"><span className="rounded-full border border-white/15 bg-black/20 px-3 py-2">FULL-TRACK PLAYBACK</span><span className="rounded-full border border-white/15 bg-black/20 px-3 py-2">ARTIST CATALOG</span><span className="rounded-full border border-white/15 bg-black/20 px-3 py-2">CONTINUOUS QUEUE</span></div>
          </div>
          <div className="pointer-events-none absolute bottom-0 right-8 hidden h-44 w-44 items-center justify-center rounded-full border border-red-200/15 bg-black/20 text-5xl font-black tracking-[-.1em] text-white/10 md:flex">TMD<span className="text-red-500/40">.</span></div>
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
