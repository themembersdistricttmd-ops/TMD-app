import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import MusicCatalog from "./music-catalog";

export const dynamic = "force-dynamic";

export default async function MusicPage() {
  const db = await createClient();
  const { data, error } = await db.from("tmd_public_music_catalog").select("release_id,title,artist_name,artist_id,created_at").order("created_at", { ascending: false }).limit(250);
  const tracks = (data || []).map((row: { release_id: string; title: string; artist_name: string; artist_id: string; created_at: string }) => ({
    id: row.release_id,
    title: row.title,
    artist: row.artist_name,
    artistId: row.artist_id,
    src: "/api/releases/" + row.release_id,
    createdAt: row.created_at,
  }));

  return (
    <main className="min-h-screen bg-[#070707] px-4 pb-36 pt-7 text-white sm:px-6">
      <div className="mx-auto max-w-6xl">
        <Link href="/" className="text-[10px] font-bold uppercase tracking-[.24em] text-zinc-500">← The Members District</Link>
        <section className="relative mt-6 overflow-hidden rounded-[30px] border border-red-500/20 bg-[radial-gradient(ellipse_at_78%_12%,rgba(220,38,38,.28),transparent_38%),linear-gradient(125deg,#211010,#090909_65%)] px-6 py-10 sm:px-10 sm:py-14">
          <p className="text-[10px] font-black tracking-[.42em] text-red-300">THE SOUND OF THE DISTRICT</p>
          <h1 className="mt-4 text-5xl font-black tracking-[-.05em] sm:text-7xl">TMD <span className="text-red-500">MUSIC.</span></h1>
          <p className="mt-4 max-w-xl text-sm leading-7 text-zinc-300">The records, the voices, the producers and the next wave. Press play and get inside the sound of The Members District.</p>
          <div className="mt-7 flex flex-wrap gap-3 text-[10px] font-black tracking-[.16em] text-zinc-300"><span className="rounded-full border border-white/15 px-4 py-2">TMD RELEASES</span><span className="rounded-full border border-white/15 px-4 py-2">ARTIST CATALOG</span><span className="rounded-full border border-white/15 px-4 py-2">LISTEN NOW</span></div>
        </section>
        <section className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.3em] text-red-300">OFFICIAL CATALOG</p><h2 className="mt-2 text-3xl font-black">New in the District</h2></div><span className="text-xs text-zinc-500">{tracks.length} approved {tracks.length === 1 ? "release" : "releases"}</span></div>
          {error ? <div className="mt-5 rounded-2xl border border-amber-300/20 bg-amber-300/[.05] p-5"><h3 className="font-bold text-amber-100">Music catalog setup required</h3><p className="mt-2 text-sm leading-6 text-zinc-400">The secure public catalog function has not been installed in this Supabase project yet. Apply the TMD streaming migration to activate approved releases.</p></div> : <MusicCatalog tracks={tracks} />}
        </section>
        <section className="mt-12 grid gap-4 sm:grid-cols-2">
          <article className="rounded-2xl border border-white/10 bg-[#101010] p-5"><p className="text-[9px] font-black tracking-[.25em] text-red-300">THE ARTISTS</p><h3 className="mt-2 text-xl font-black">The people behind the sound.</h3><p className="mt-2 text-sm leading-6 text-zinc-400">Explore the official TMD roster and follow each artist's releases.</p><Link href="/explore" className="mt-4 inline-block text-xs font-bold text-red-300">Discover artists →</Link></article>
          <article className="rounded-2xl border border-white/10 bg-[#101010] p-5"><p className="text-[9px] font-black tracking-[.25em] text-red-300">THE PRODUCERS</p><h3 className="mt-2 text-xl font-black">Built from the beat up.</h3><p className="mt-2 text-sm leading-6 text-zinc-400">Meet the producers shaping the TMD sound.</p><Link href="/producers/vonnysinatra" className="mt-4 inline-block text-xs font-bold text-red-300">Meet VonnySinatra →</Link></article>
        </section>
      </div>
    </main>
  );
}
