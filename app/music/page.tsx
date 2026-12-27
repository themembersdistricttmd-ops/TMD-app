import { createClient } from "@/lib/supabase/server";
import MusicCatalog from "./music-catalog";

export const dynamic = "force-dynamic";

export default async function MusicPage() {
  const db = await createClient();
  const [{ data: tracks, error }, { data: artists }] = await Promise.all([
    db.from("tmd_public_music_catalog")
      .select("release_id,title,artist_name,artist_id,artwork_path,created_at")
      .order("created_at", { ascending: false })
      .limit(500),
    db.from("artist_profiles")
      .select("id,user_id,stage_name,photo_url,cover_url")
      .eq("status", "active")
      .order("stage_name", { ascending: true }),
  ]);

  const catalogTracks = (tracks || []).map((row: { release_id: string; title: string; artist_name: string; artist_id: string; artwork_path: string | null; created_at: string }) => ({
    id: row.release_id,
    title: row.title,
    artist: row.artist_name,
    artistId: row.artist_id,
    src: "/api/releases/" + row.release_id,
    artworkUrl: row.artwork_path ? "/api/releases/" + row.release_id + "/artwork" : null,
    createdAt: row.created_at,
  }));
  const roster = (artists || []).map((artist: { id: string; user_id: string; stage_name: string; photo_url: string | null; cover_url: string | null }) => ({
    id: artist.id,
    userId: artist.user_id,
    name: artist.stage_name,
    photoUrl: artist.photo_url,
    coverUrl: artist.cover_url,
  }));

  return (
    <main className="h-[calc(100dvh-162px)] overflow-hidden bg-[#070707] px-4 pt-4 text-white sm:px-6">
      <div className="mx-auto h-full max-w-6xl overflow-y-auto overscroll-contain pb-40 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {error ? (
          <div className="mt-8 rounded-2xl border border-amber-300/20 bg-amber-300/[.05] p-5">
            <h2 className="font-bold text-amber-100">TMD Music is temporarily unavailable</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-400">The music catalog could not be loaded. Please try again shortly.</p>
          </div>
        ) : <MusicCatalog tracks={catalogTracks} artists={roster} />}
      </div>
    </main>
  );
}
