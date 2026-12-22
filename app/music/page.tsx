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
    <main className="min-h-screen bg-[#070707] px-4 pb-44 pt-5 text-white sm:px-6">
      <div className="mx-auto max-w-6xl">
        {error ? (
          <div className="mt-8 rounded-2xl border border-amber-300/20 bg-amber-300/[.05] p-5">
            <h2 className="font-bold text-amber-100">Music is temporarily unavailable</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-400">The approved TMD catalog could not be loaded. Please try again shortly.</p>
          </div>
        ) : <MusicCatalog tracks={tracks} />}
      </div>
    </main>
  );
}
