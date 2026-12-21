"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import VerifiedBadge from "@/components/VerifiedBadge";
import NotificationSignal from "@/components/NotificationSignal";

type Artist = {
  id: string;
  user_id: string | null;
  stage_name: string;
  bio: string | null;
  photo_url: string | null;
  avatar_url: string | null;
  cover_url: string | null;
  is_home_artist: boolean;
};

type Release = {
  id: string;
  artist_id: string | null;
  title: string;
  submission_type: "song" | "video";
  file_url: string | null;
  created_at: string;
};

function SectionHeading({ eyebrow, title, href, linkLabel = "View all" }: {
  eyebrow: string;
  title: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <div>
        <p className="text-[9px] font-black tracking-[.32em] text-red-400">{eyebrow}</p>
        <h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">{title}</h2>
      </div>
      {href && <Link href={href} className="shrink-0 text-xs font-bold text-red-300 transition hover:text-white">{linkLabel} ↗</Link>}
    </div>
  );
}

export default function TMDHomeExperience() {
  const [artists, setArtists] = useState<Artist[]>([{
    id: "wayne35-featured",
    user_id: null,
    stage_name: "Wayne35",
    bio: "CEO/Founder",
    photo_url: null,
    avatar_url: null,
    cover_url: null,
    is_home_artist: true,
  }]);
  const [releases, setReleases] = useState<Release[]>([]);
  const [loading, setLoading] = useState(true);
  const latestAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let active = true;

    async function loadHome() {
      const db = createClient();
      if (!db) {
        if (active) setLoading(false);
        return;
      }

      try {
        const [artistResult, wayneProfileResult, releaseResult] = await Promise.all([
          db.from("artist_profiles")
            .select("id,user_id,stage_name,bio,photo_url,cover_url,is_home_artist")
            .eq("status", "active")
            .order("created_at", { ascending: false }),
          db.from("member_profiles")
            .select("user_id,avatar_url,cover_url")
            .eq("username", "wayne35__")
            .maybeSingle(),
          db.from("submissions")
            .select("id,artist_id,title,submission_type,file_url,created_at")
            .eq("status", "approved")
            .in("submission_type", ["song", "video"])
            .order("created_at", { ascending: false })
            .limit(12),
        ]);

        if (!active) return;

        const dbArtists = (artistResult.data || []) as Omit<Artist, "avatar_url">[];
        const userIds = [...new Set(dbArtists.map((artist) => artist.user_id).filter((id): id is string => Boolean(id)))];
        let profiles: { user_id: string; avatar_url: string | null; cover_url: string | null }[] = [];

        if (userIds.length) {
          const profileResult = await db.from("member_profiles")
            .select("user_id,avatar_url,cover_url")
            .in("user_id", userIds);
          profiles = profileResult.data || [];
        }

        const profileByUser = new Map(profiles.map((profile) => [profile.user_id, profile]));
        const merged: Artist[] = dbArtists.map((artist) => {
          const profile = profileByUser.get(artist.user_id || "");
          return {
            ...artist,
            bio: artist.stage_name.trim().toLowerCase() === "wayne35" ? "CEO/Founder" : artist.bio,
            avatar_url: profile?.avatar_url || artist.photo_url || null,
            cover_url: profile?.cover_url || artist.cover_url || null,
            is_home_artist: Boolean(artist.is_home_artist),
          };
        });

        if (!merged.some((artist) => artist.stage_name.trim().toLowerCase() === "wayne35")) {
          const wayneProfile = wayneProfileResult.data;
          merged.unshift({
            id: "wayne35-featured",
            user_id: wayneProfile?.user_id || null,
            stage_name: "Wayne35",
            bio: "CEO/Founder",
            photo_url: null,
            avatar_url: wayneProfile?.avatar_url || null,
            cover_url: wayneProfile?.cover_url || null,
            is_home_artist: true,
          });
        }

        setArtists(merged);
        setReleases((releaseResult.data || []) as Release[]);
      } catch {
        // Keep the homepage shell available if a live content shelf is unavailable.
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadHome();
    return () => { active = false; };
  }, []);

  const featuredArtist = useMemo(() => {
    return artists.find((artist) => artist.stage_name.trim().toLowerCase() === "wayne35")
      || artists.find((artist) => artist.is_home_artist)
      || artists[0]
      || null;
  }, [artists]);

  const artistReleases = useMemo(() => {
    if (!featuredArtist) return [];
    return releases.filter((release) => release.artist_id === featuredArtist.id);
  }, [featuredArtist, releases]);

  const latestSong = artistReleases.find((release) => release.submission_type === "song" && release.file_url) || null;
  const latestBehindTheScenes = artistReleases.find((release) => release.submission_type === "video" && release.file_url)
    || releases.find((release) => release.submission_type === "video" && release.file_url)
    || null;
  const districtReleases = releases.filter((release) => release.id !== latestSong?.id).slice(0, 6);

  return (
    <main className="tmd-app-shell min-h-screen w-full min-w-0 overflow-x-clip bg-black px-4 pb-32 pt-5 text-white sm:px-6">
      <div className="mx-auto w-full min-w-0 max-w-6xl">
        <div className="mb-3 flex items-center justify-between gap-4">
          <p className="text-[10px] font-black tracking-[.28em] text-zinc-500">YOUR DISTRICT. YOUR CULTURE.</p>
          <NotificationSignal />
        </div>

        <section className="relative isolate min-h-[500px] overflow-hidden rounded-[30px] border border-white/10 bg-[#090909] sm:min-h-[570px]">
          {featuredArtist?.cover_url ? (
            <img src={featuredArtist.cover_url} alt={featuredArtist.stage_name + " cover"} className="absolute inset-0 -z-20 h-full w-full object-cover object-center" />
          ) : (
            <div className="absolute inset-0 -z-20 bg-[radial-gradient(ellipse_at_78%_18%,rgba(220,38,38,.34),transparent_42%),linear-gradient(125deg,#251010,#090909_65%)]" />
          )}
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/45 to-black/5" />
          {featuredArtist?.avatar_url && (
            <div className="absolute right-5 top-5 hidden h-20 w-20 overflow-hidden rounded-full border-2 border-white/70 shadow-2xl sm:block lg:right-8 lg:top-8 lg:h-24 lg:w-24">
              <img src={featuredArtist.avatar_url} alt={featuredArtist.stage_name + " profile"} className="h-full w-full object-cover" />
            </div>
          )}
          <div className="flex min-h-[500px] flex-col justify-end p-6 sm:min-h-[570px] sm:p-10 lg:p-12">
            <div className="max-w-2xl">
              <p className="text-[9px] font-black tracking-[.35em] text-red-300">{featuredArtist ? "THE DISTRICT HOME ARTIST" : "THE DISTRICT STARTS HERE"}</p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <h1 className="text-5xl font-black leading-none tracking-tight sm:text-7xl">{featuredArtist?.stage_name || "THE DISTRICT"}</h1>
                {featuredArtist && <VerifiedBadge className="h-7 w-7 sm:h-8 sm:w-8" label="Verified by The Members District" />}
              </div>
              <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-200 sm:text-base">
                {featuredArtist?.bio || "Your place for the artists, music, stories, and experiences shaping The Members District."}
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                {latestSong ? (
                  <button type="button" onClick={() => { void latestAudioRef.current?.play(); }} className="inline-flex items-center justify-center rounded-full bg-red-600 px-6 py-3 text-xs font-black text-white transition hover:bg-red-500">
                    ▶ <span className="ml-2">Play Latest Release</span>
                  </button>
                ) : (
                  <Link href="/wayne35" className="inline-flex items-center justify-center rounded-full bg-red-600 px-6 py-3 text-xs font-black text-white transition hover:bg-red-500">Explore Music ↗</Link>
                )}
                <Link href={featuredArtist?.id === "wayne35-featured" ? "/wayne35" : featuredArtist ? "/artists/" + featuredArtist.id : "/explore"} className="inline-flex items-center justify-center rounded-full border border-white/25 bg-black/45 px-6 py-3 text-xs font-bold text-white transition hover:border-red-400/60">
                  Artist Profile ↗
                </Link>
              </div>
              {latestSong && <audio ref={latestAudioRef} preload="none" className="mt-4 h-8 max-w-sm" src={"/api/releases/" + encodeURIComponent(latestSong.id)}>Your browser does not support audio playback.</audio>}
            </div>
          </div>
        </section>


        <section className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { title: "Music", detail: "Listen to the District", href: "/wayne35", mark: "♫" },
            { title: "Artists", detail: "Meet the roster", href: "/explore", mark: "✳" },
            { title: "Series", detail: "Watch TMD Originals", href: "/series", mark: "▶" },
            { title: "Events", detail: "What's happening", href: "/district", mark: "⌁" },
          ].map((tile) => (
            <Link key={tile.title} href={tile.href} className="rounded-[20px] border border-white/10 bg-[#0b0b0b] p-4 transition hover:border-red-500/40 hover:bg-[#111]">
              <span className="text-2xl text-red-300">{tile.mark}</span>
              <h2 className="mt-3 text-base font-black">{tile.title}</h2>
              <p className="mt-1 text-[10px] text-zinc-500">{tile.detail}</p>
            </Link>
          ))}
        </section>

        <section className="mt-11">
          <SectionHeading eyebrow={featuredArtist ? "THE DISTRICT HOME ARTIST" : "FRESH INSIDE TMD"} title={featuredArtist ? "New from " + featuredArtist.stage_name : "New from the District"} href="/explore" linkLabel="Explore roster" />
          {loading ? (
            <div className="flex gap-3 overflow-hidden">{[0, 1, 2].map((item) => <div key={item} className="h-56 min-w-[72%] animate-pulse rounded-[22px] border border-white/10 bg-[#0b0b0b] sm:min-w-[32%]" />)}</div>
          ) : artistReleases.length ? (
            <div className="flex snap-x gap-3 overflow-x-auto pb-3">
              {artistReleases.slice(0, 6).map((release) => (
                <article key={release.id} className="w-[78%] min-w-[78%] snap-start overflow-hidden rounded-[22px] border border-white/10 bg-[#0b0b0b] sm:w-[32%] sm:min-w-[32%]">
                  <div className="relative flex aspect-[16/10] items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_70%_15%,rgba(220,38,38,.24),transparent_55%),linear-gradient(135deg,#191010,#080808)]">
                    {featuredArtist?.cover_url ? <img src={featuredArtist.cover_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-55" /> : null}
                    <span className="relative text-5xl text-white/90">{release.submission_type === "song" ? "♫" : "▶"}</span>
                    <span className="absolute left-3 top-3 rounded-full border border-white/15 bg-black/70 px-2.5 py-1 text-[8px] font-black tracking-[.2em] text-zinc-200">{release.submission_type === "song" ? "TMD MUSIC" : "TMD VIDEO"}</span>
                  </div>
                  <div className="p-4">
                    <h3 className="truncate text-sm font-black">{release.title}</h3>
                    <p className="mt-1 text-[10px] text-zinc-500">Approved release · {featuredArtist?.stage_name}</p>
                    {release.submission_type === "song" && release.file_url && <audio controls preload="none" className="mt-3 h-8 w-full" src={"/api/releases/" + encodeURIComponent(release.id)}>Your browser does not support audio playback.</audio>}
                    {release.submission_type === "video" && <Link href="/explore" className="mt-3 inline-flex text-[10px] font-bold text-red-300">Watch in Explore ↗</Link>}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-[22px] border border-white/10 bg-[#0b0b0b] px-5 py-7">
              <p className="text-base font-black">The next drop is on the way.</p>
              <p className="mt-2 text-sm leading-6 text-zinc-500">When this artist has approved releases, they’ll show up here first.</p>
              <Link href="/explore" className="mt-4 inline-flex text-xs font-bold text-red-300">Discover the TMD roster ↗</Link>
            </div>
          )}
        </section>

        {latestBehindTheScenes && (
          <section className="mt-11">
            <SectionHeading eyebrow="CLOSER TO THE CREATIVE" title="Behind the Artist" href="/explore" linkLabel="More videos" />
            <Link href="/explore" className="group relative block min-h-[210px] overflow-hidden rounded-[26px] border border-white/10 bg-[radial-gradient(ellipse_at_85%_10%,rgba(220,38,38,.24),transparent_48%),linear-gradient(110deg,#211010,#090909_72%)] p-6 sm:min-h-[250px] sm:p-9">
              {featuredArtist?.cover_url && <img src={featuredArtist.cover_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-20 transition duration-500 group-hover:scale-[1.02]" />}
              <div className="relative flex h-full min-h-[160px] max-w-xl flex-col justify-end">
                <p className="text-[9px] font-black tracking-[.3em] text-red-300">FROM THE TMD VIDEO SHELF</p>
                <h3 className="mt-3 text-2xl font-black sm:text-3xl">{latestBehindTheScenes.title}</h3>
                <p className="mt-2 text-sm text-zinc-300">{featuredArtist?.stage_name || "TMD artists"} · Behind-the-scenes video</p>
                <span className="mt-5 inline-flex w-fit rounded-full border border-white/25 bg-black/50 px-5 py-3 text-xs font-black">Watch in Explore ↗</span>
              </div>
            </Link>
          </section>
        )}

        <section className="mt-11">
          <SectionHeading eyebrow="MORE FROM THE ROSTER" title="Just added to the District" href="/explore" linkLabel="See everything" />
          {loading ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((item) => <div key={item} className="h-32 animate-pulse rounded-[20px] border border-white/10 bg-[#0b0b0b]" />)}</div>
          ) : districtReleases.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {districtReleases.slice(0, 6).map((release) => (
                <article key={release.id} className="flex min-w-0 items-center gap-4 rounded-[20px] border border-white/10 bg-[#0b0b0b] p-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[radial-gradient(ellipse_at_70%_15%,rgba(220,38,38,.28),transparent_65%),#171010] text-2xl">{release.submission_type === "song" ? "♫" : "▶"}</div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-black">{release.title}</h3>
                    <p className="mt-1 text-[10px] text-zinc-500">{release.submission_type === "song" ? "Music" : "Video"} · Approved TMD release</p>
                    {release.submission_type === "song" && release.file_url && <audio controls preload="none" className="mt-2 h-8 w-full" src={"/api/releases/" + encodeURIComponent(release.id)}>Your browser does not support audio playback.</audio>}
                    {release.submission_type === "video" && <Link href="/explore" className="mt-2 inline-flex text-[10px] font-bold text-red-300">Watch ↗</Link>}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="rounded-[20px] border border-white/10 bg-[#0b0b0b] p-5 text-sm text-zinc-500">New approved music and videos from the TMD roster will appear here.</p>
          )}
        </section>

        <section className="relative mt-11 overflow-hidden rounded-[28px] border border-red-500/25 bg-[radial-gradient(ellipse_at_85%_5%,rgba(220,38,38,.22),transparent_45%),linear-gradient(120deg,#1b0a0c,#080808_72%)] p-7 sm:p-10">
          <div className="relative max-w-2xl">
            <p className="text-[9px] font-black tracking-[.34em] text-red-300">TMD ORIGINAL PROGRAMMING</p>
            <h2 className="mt-3 text-3xl font-black sm:text-4xl">The stories behind the District.</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-300">The people, music, studio sessions, relationships, and real moments shaping The Members District.</p>
            <Link href="/series" className="mt-6 inline-flex rounded-full bg-red-600 px-6 py-3 text-xs font-black text-white transition hover:bg-red-500">Enter TMD Originals ↗</Link>
          </div>
        </section>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6">
          <p className="text-[9px] font-black tracking-[.25em] text-zinc-600">THE MEMBERS DISTRICT</p>
          <Link href="/district" className="text-xs font-bold text-red-300 transition hover:text-white">Step into the District ↗</Link>
        </div>
      </div>
    </main>
  );
}
