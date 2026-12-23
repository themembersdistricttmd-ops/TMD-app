export const dynamic = "force-dynamic";

import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import SeriesEpisodePlayer from "./series-episode-player";

export default async function SeriesPage() {
  const db = await createClient();
  const [seasonResult, castResult] = await Promise.all([
    db.from("series_seasons").select("*").eq("status", "published").order("season_number"),
    db.from("series_cast").select("*").eq("status", "published").order("stage_name"),
  ]);
  const seasons = seasonResult.data || [];
  const cast = castResult.data || [];
  const seasonIds = seasons.map((season: { id: string }) => season.id);
  const { data: episodes } = seasonIds.length
    ? await db.from("series_episodes").select("*").in("season_id", seasonIds).eq("status", "published").order("episode_number")
    : { data: [] };
  const episodeRows = episodes || [];
  const confessionalsResult = await db.from("series_confessionals").select("*").eq("status", "published").eq("consent_status", "cleared").order("created_at", { ascending: false });
  const confessionals = confessionalsResult.data || [];
  const assetsResult = await db.from("series_assets").select("*").eq("status", "published").in("consent_status", ["cleared", "not_required"]).order("created_at", { ascending: false });
  const assets = assetsResult.data || [];
  const featuredEpisode = episodeRows.find((episode: any) => episode.thumbnail_url) || episodeRows[0];
  const featuredSeason = seasons[0];

  return (
    <main className="min-h-screen bg-[#050505] pb-36 pt-2 text-white">
      <div className="mx-auto max-w-7xl">
        <header className="flex items-center justify-between px-4 py-3 sm:px-7">
          <Link href="/" className="text-[10px] font-black tracking-[.25em] text-zinc-500">THE MEMBERS DISTRICT</Link>
          <span className="rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-[9px] font-black tracking-[.2em] text-red-300">TMD ORIGINALS · STREAMING</span>
        </header>

        <nav className="sticky top-0 z-30 flex gap-6 overflow-x-auto border-y border-white/10 bg-[#080808]/95 px-4 py-3 text-[10px] font-black tracking-[.18em] text-zinc-400 backdrop-blur sm:px-7">
          <a href="#featured" className="shrink-0 text-white">FEATURED</a>
          <a href="#episodes" className="shrink-0">EPISODES</a>
          <a href="#confessional" className="shrink-0">THE CONFESSIONAL</a>
          <a href="#cast" className="shrink-0">CAST</a>
          <a href="#extras" className="shrink-0">EXTRAS</a>
        </nav>

        <section id="featured" className="relative isolate mx-0 mt-2 min-h-[520px] overflow-hidden border-y border-white/10 bg-[#111] sm:mx-6 sm:mt-4 sm:min-h-[620px] sm:rounded-[26px]">
          {featuredEpisode?.thumbnail_url && <img src={featuredEpisode.thumbnail_url} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" />}
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black via-black/75 to-black/15" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-transparent to-black/10" />
          <div className="flex min-h-[520px] max-w-2xl flex-col justify-end p-6 sm:min-h-[620px] sm:p-12">
            <p className="text-[9px] font-black tracking-[.4em] text-red-300">A THE MEMBERS DISTRICT ORIGINAL</p>
            <h1 className="mt-5 text-5xl font-black leading-[.88] tracking-[-.055em] sm:text-7xl">TMD<br /><span className="text-red-500">THE SERIES.</span></h1>
            <p className="mt-5 max-w-xl text-sm leading-7 text-zinc-200 sm:text-base">Real people. Real stories. No polished industry script. Step inside the music, the relationships, the business, and the moments that make The Members District.</p>
            <div className="mt-5 flex flex-wrap items-center gap-3 text-[9px] font-black tracking-[.18em] text-zinc-400">
              <span className="rounded bg-red-600 px-3 py-2 text-white">TMD ORIGINAL</span>
              <span>{seasons.length} {seasons.length === 1 ? "SEASON" : "SEASONS"}</span>
              <span>·</span>
              <span>{episodeRows.length} EPISODES</span>
            </div>
            <div className="mt-7 flex flex-wrap gap-3">
              {featuredEpisode ? <a href="#episodes" className="rounded-full bg-white px-6 py-3 text-xs font-black text-black transition hover:bg-zinc-200">▶ &nbsp; Explore episodes</a> : <span className="rounded-full bg-white/10 px-6 py-3 text-xs font-bold text-zinc-400">First episodes coming soon</span>}
              <a href="#extras" className="rounded-full border border-white/25 bg-black/30 px-6 py-3 text-xs font-bold text-white">Behind the scenes</a>
            </div>
          </div>
          <div className="absolute bottom-5 right-5 hidden rounded-xl border border-white/15 bg-black/45 px-4 py-3 text-right backdrop-blur sm:block">
            <p className="text-[8px] font-black tracking-[.25em] text-red-300">STREAMING ON</p><p className="mt-1 text-sm font-black">THE MEMBERS DISTRICT</p>
          </div>
        </section>

        {seasons.length > 0 ? <section id="episodes" className="mt-12 scroll-mt-20">
          <div className="flex items-end justify-between gap-4 px-4 sm:px-7"><div><p className="text-[9px] font-black tracking-[.35em] text-red-300">PICK UP WHERE YOU LEFT OFF</p><h2 className="mt-2 text-2xl font-black sm:text-3xl">Now streaming</h2></div><span className="text-[10px] text-zinc-500">{episodeRows.length} episodes</span></div>
          {seasons.map((season: any) => {
            const seasonEpisodes = episodeRows.filter((episode: any) => episode.season_id === season.id);
            return <section key={season.id} className="mt-8">
              <div className="mb-4 flex items-end justify-between gap-4 px-4 sm:px-7"><div><p className="text-[9px] font-black tracking-[.25em] text-zinc-500">SEASON {String(season.season_number).padStart(2, "0")}</p><h3 className="mt-1 text-xl font-black">{season.title}</h3>{season.synopsis && <p className="mt-1 max-w-xl text-xs leading-5 text-zinc-500">{season.synopsis}</p>}</div><span className="shrink-0 text-[9px] font-bold tracking-[.15em] text-zinc-600">{seasonEpisodes.length} EPISODES</span></div>
              {seasonEpisodes.length ? <div className="grid grid-cols-1 gap-4 px-4 pb-4 sm:grid-cols-2 sm:px-7 lg:grid-cols-3">{seasonEpisodes.map((episode: any) => <div key={episode.id} className="min-w-0"><SeriesEpisodePlayer episode={episode} /></div>)}</div> : <p className="px-4 text-xs text-zinc-600 sm:px-7">Episodes for this season are being prepared.</p>}
            </section>;
          })}
        </section> : <section id="episodes" className="mx-4 mt-10 rounded-3xl border border-white/10 bg-[#111] p-7 sm:mx-7 sm:p-10"><p className="text-[9px] font-black tracking-[.35em] text-red-300">FIRST SEASON IN PRODUCTION</p><h2 className="mt-3 text-2xl font-black">The story is being built right now.</h2><p className="mt-3 max-w-2xl text-sm leading-7 text-zinc-400">Episodes appear here once produced, approved, and cleared for release. The production team manages seasons, episode order, cast, and release status from the CEO desk.</p><Link href="/admin/series" className="mt-5 inline-block text-xs font-bold text-red-300">Production workspace →</Link></section>}

        {confessionals.length > 0 && <section id="confessional" className="mt-14 scroll-mt-20"><div className="px-4 sm:px-7"><p className="text-[9px] font-black tracking-[.35em] text-red-300">EXCLUSIVE SHORTS</p><h2 className="mt-2 text-2xl font-black sm:text-3xl">The Confessional</h2><p className="mt-1 text-xs text-zinc-500">Unfiltered moments straight from the booth.</p></div><div className="mt-5 flex gap-4 overflow-x-auto px-4 pb-3 sm:px-7">{confessionals.map((item: any) => <article key={item.id} className="w-[280px] shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-[#111]"><div className="aspect-video bg-black">{item.video_url && <video src={item.video_url} controls playsInline preload="none" className="h-full w-full object-cover" />}</div><div className="p-4"><p className="text-[9px] font-black tracking-[.2em] text-red-300">TMD SHORT</p><h3 className="mt-2 text-base font-black">{item.title}</h3><p className="mt-1 text-xs text-zinc-500">{item.display_name}</p></div></article>)}</div></section>}

        {cast.length > 0 && <section id="cast" className="mt-14 scroll-mt-20"><div className="px-4 sm:px-7"><p className="text-[9px] font-black tracking-[.35em] text-red-300">MEET THE PEOPLE</p><h2 className="mt-2 text-2xl font-black sm:text-3xl">Cast & personalities</h2></div><div className="mt-5 flex gap-4 overflow-x-auto px-4 pb-3 sm:px-7">{cast.map((person: any) => <article key={person.id} className="w-[190px] shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-[#111]">{person.photo_url ? <img src={person.photo_url} alt="" className="aspect-[4/5] w-full object-cover" /> : <div className="grid aspect-[4/5] place-items-center bg-[#191919] text-3xl font-black text-zinc-600">TMD</div>}<div className="p-3"><h3 className="font-black">{person.stage_name}</h3><p className="mt-1 text-[10px] font-bold text-red-300">{person.role}</p><p className="mt-2 line-clamp-3 text-xs leading-5 text-zinc-500">{person.bio}</p></div></article>)}</div></section>}

        {assets.length > 0 && <section id="extras" className="mt-14 scroll-mt-20"><div className="px-4 sm:px-7"><p className="text-[9px] font-black tracking-[.35em] text-red-300">BONUS CONTENT</p><h2 className="mt-2 text-2xl font-black sm:text-3xl">Behind the scenes</h2></div><div className="mt-5 grid gap-3 px-4 sm:grid-cols-2 sm:px-7 lg:grid-cols-3">{assets.map((asset: any) => <a key={asset.id} href={asset.asset_url} target="_blank" rel="noreferrer" className="rounded-2xl border border-white/10 bg-[#111] p-5 transition hover:border-red-500/30"><p className="text-[9px] font-black uppercase tracking-[.2em] text-red-300">{String(asset.asset_type).replaceAll("_", " ")}</p><h3 className="mt-2 font-black">{asset.title}</h3><p className="mt-2 text-xs text-zinc-500">View bonus content ↗</p></a>)}</div></section>}

        <footer className="mt-16 border-t border-white/10 px-4 py-7 text-[9px] font-bold tracking-[.2em] text-zinc-600 sm:px-7">THE MEMBERS DISTRICT · A KILLA KEN FOLK EXPERIENCE</footer>
      </div>
    </main>
  );
}
