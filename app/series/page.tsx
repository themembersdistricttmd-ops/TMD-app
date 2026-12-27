export const dynamic = "force-dynamic";

import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import SeriesEpisodePlayer from "./series-episode-player";
import TMDAdSlot from "@/components/TMDAdSlot";

const pillars = [
  ["01", "The Studio", "Producers, recording sessions, collaborations, creative differences, and the work behind the records."],
  ["02", "Life in the District", "The people, friendships, relationships, neighborhoods, events, and everyday moments around TMD."],
  ["03", "The Confessional", "Direct-to-camera booth interviews where artists and personalities speak in their own words."],
  ["04", "Building TMD", "The real decisions, challenges, business moves, setbacks, and wins as The Members District grows."],
];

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
  const assetsResult = await db.from("series_assets").select("*").eq("status", "published").in("consent_status", ["cleared", "not_required"]).order("created_at", { ascending: false });
  const assets = assetsResult.data || [];
  const confessionalsResult = await db.from("series_confessionals").select("*").eq("status", "published").eq("consent_status", "cleared").order("created_at", { ascending: false });
  const confessionals = confessionalsResult.data || [];

  return (
    <main className="min-h-screen bg-[#070707] px-4 pb-36 pt-7 text-white sm:px-6">
      <div className="mx-auto max-w-6xl">
        <Link href="/" className="text-[10px] font-bold uppercase tracking-[.24em] text-zinc-500">← The Members District</Link>
        <section className="relative mt-6 overflow-hidden rounded-[30px] border border-red-500/25 bg-[radial-gradient(ellipse_at_78%_18%,rgba(220,38,38,.28),transparent_38%),linear-gradient(135deg,#281010,#090909_68%)] px-6 py-12 sm:px-10 sm:py-16">
          <p className="text-[10px] font-black tracking-[.42em] text-red-300">THE PEOPLE. THE MUSIC. THE REAL STORY.</p>
          <h1 className="mt-5 text-5xl font-black leading-[.92] tracking-[-.05em] sm:text-7xl">TMD:<br /><span className="text-red-500">THE SERIES.</span></h1>
          <p className="mt-6 max-w-2xl text-sm leading-7 text-zinc-300">An unscripted look inside The Members District. Follow the artists, producers, relationships, culture, and real-life moments as the District is built—told by the people living it.</p>
          <div className="mt-8 flex flex-wrap items-center gap-3"><span className="rounded-full bg-red-600 px-5 py-3 text-[10px] font-black tracking-[.16em]">TMD ORIGINAL PROGRAMMING</span><span className="text-[10px] font-bold tracking-[.2em] text-zinc-400">{seasons.length} SEASONS · {episodeRows.length} EPISODES</span></div>
        </section>
        <TMDAdSlot placement="series" />

        <section className="mt-10">
          <p className="text-[9px] font-black tracking-[.34em] text-red-300">THE NETWORK</p><h2 className="mt-2 text-3xl font-black">Inside the District.</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">{pillars.map(([number, title, description]) => <article key={number} className="rounded-[22px] border border-white/10 bg-[linear-gradient(145deg,#171717,#0c0c0c)] p-5"><p className="text-[9px] font-black tracking-[.2em] text-red-400">{number} / ORIGINAL FORMAT</p><h3 className="mt-4 text-xl font-black">{title}</h3><p className="mt-2 text-sm leading-6 text-zinc-400">{description}</p></article>)}</div>
        </section>

        {seasons.length ? <section className="mt-14">
          <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.34em] text-red-300">NOW STREAMING ON TMD</p><h2 className="mt-2 text-3xl font-black">Seasons & episodes</h2></div><span className="text-xs text-zinc-500">Original programming</span></div>
          {seasons.map((season: any) => {
            const seasonEpisodes = episodeRows.filter((episode: any) => episode.season_id === season.id);
            return <section key={season.id} className="mt-8">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-4"><div><p className="text-[9px] font-black tracking-[.25em] text-red-300">SEASON {String(season.season_number).padStart(2, "0")}</p><h3 className="mt-1 text-2xl font-black">{season.title}</h3><p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">{season.synopsis}</p></div><span className="text-[10px] font-bold tracking-[.15em] text-zinc-500">{seasonEpisodes.length} EPISODES</span></div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{seasonEpisodes.map((episode: any) => <SeriesEpisodePlayer key={episode.id} episode={episode} />)}</div>
              {!seasonEpisodes.length && <p className="mt-4 text-sm text-zinc-600">Episodes for this season are being prepared.</p>}
            </section>;
          })}
        </section> : <section className="mt-12 rounded-[24px] border border-red-500/20 bg-red-500/[.055] p-7"><p className="text-[9px] font-black tracking-[.34em] text-red-300">FIRST SEASON</p><h2 className="mt-3 text-2xl font-black">The story is being built right now.</h2><p className="mt-3 max-w-2xl text-sm leading-7 text-zinc-400">Episodes and behind-the-scenes footage appear here once produced, approved, and cleared for release. The production team manages seasons, episode order, cast and release status from the CEO desk.</p><Link href="/admin/series" className="mt-5 inline-block text-xs font-bold text-red-300">Production workspace →</Link></section>}

        {cast.length > 0 && <section className="mt-14"><p className="text-[9px] font-black tracking-[.3em] text-red-300">THE PEOPLE</p><h2 className="mt-2 text-3xl font-black">Cast & personalities</h2><div className="mt-5 grid gap-4 sm:grid-cols-3">{cast.map((person: any) => <article key={person.id} className="rounded-2xl border border-white/10 bg-[#101010] p-4">{person.photo_url && <img src={person.photo_url} alt="" className="mb-4 aspect-[4/5] w-full rounded-xl object-cover" />}<h3 className="font-black">{person.stage_name}</h3><p className="mt-1 text-xs text-red-300">{person.role}</p><p className="mt-2 text-sm leading-6 text-zinc-400">{person.bio}</p></article>)}</div></section>}

        {confessionals.length > 0 && <section className="mt-14"><p className="text-[9px] font-black tracking-[.3em] text-red-300">THE CONFESSIONAL</p><h2 className="mt-2 text-3xl font-black">Straight from the booth.</h2><div className="mt-5 grid gap-3 sm:grid-cols-2">{confessionals.map((item: any) => <article key={item.id} className="rounded-2xl border border-white/10 bg-[#101010] p-5"><p className="text-[9px] font-black tracking-[.2em] text-red-300">{item.title}</p><h3 className="mt-2 text-xl font-black">{item.display_name}</h3>{item.video_url && <video src={item.video_url} controls playsInline preload="none" className="mt-4 aspect-video w-full rounded-xl bg-black" />}</article>)}</div></section>}
        {assets.length > 0 && <section className="mt-14"><p className="text-[9px] font-black tracking-[.3em] text-red-300">FROM THE PRODUCTION FLOOR</p><h2 className="mt-2 text-3xl font-black">Behind the scenes</h2><div className="mt-5 grid gap-3 sm:grid-cols-2">{assets.map((asset: any) => <a key={asset.id} href={asset.asset_url} target="_blank" rel="noreferrer" className="rounded-2xl border border-white/10 bg-[#101010] p-5"><p className="text-[9px] font-black uppercase tracking-[.2em] text-red-300">{String(asset.asset_type).replaceAll("_", " ")}</p><h3 className="mt-2 font-black">{asset.title}</h3><p className="mt-2 text-xs text-zinc-500">Open production feature ↗</p></a>)}</div></section>}
        <footer className="mt-14 border-t border-white/10 pt-6 text-[9px] font-bold tracking-[.2em] text-zinc-600">THE MEMBERS DISTRICT — ORIGINAL SERIES</footer>
      </div>
    </main>
  );
}
