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
};
type Release = {
  id: string;
  artist_id: string | null;
  title: string;
  submission_type: "song" | "video";
  file_url: string | null;
  created_at: string;
};

const shortcuts = [
  { label: "Music", detail: "Listen to the District", href: "/wayne35", icon: "♫" },
  { label: "Artists", detail: "Meet the roster", href: "/explore", icon: "✳" },
  { label: "Series", detail: "Watch TMD originals", href: "/series", icon: "▶" },
  { label: "Events", detail: "Find your next link-up", href: "/district", icon: "✦" },
];

export default function TMDHomeExperience() {
  const [artists, setArtists] = useState<Artist[]>([]);
  const [releases, setReleases] = useState<Release[]>([]);
  const [homeArtistId, setHomeArtistId] = useState("");
  const [loading, setLoading] = useState(true);
  const latestAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    try {
      setHomeArtistId(localStorage.getItem("tmd:home-artist") || "");
    } catch {
      setHomeArtistId("");
    }

    let active = true;
    async function loadHome() {
      try {
        const db = createClient();
        if (!db) return;

        const [artistResult, wayneProfileResult, releaseResult] = await Promise.all([
          db.from("artist_profiles")
            .select("id,user_id,stage_name,bio,photo_url,cover_url")
            .eq("status", "active")
            .order("created_at", { ascending: false }),
          db.from("member_profiles")
            .select("user_id,avatar_url,cover_url")
            .eq("username", "wayne35__")
            .maybeSingle(),
          db.from("submissions")
            .select("id,artist_id,title,submission_type,file_url,created_at")
            .eq("status", "approved")
            .order("created_at", { ascending: false })
            .limit(8),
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
            avatar_url: profile?.avatar_url || artist.photo_url || null,
            cover_url: profile?.cover_url || artist.cover_url || null,
          };
        });

        if (!merged.some((artist) => artist.stage_name.trim().toLowerCase() === "wayne35")) {
          const wayneProfile = wayneProfileResult.data;
          merged.unshift({
            id: "wayne35-featured",
            user_id: wayneProfile?.user_id || null,
            stage_name: "Wayne35",
            bio: "Kansas City roots. Long Beach connection. The artist behind the District.",
            photo_url: null,
            avatar_url: wayneProfile?.avatar_url || null,
            cover_url: wayneProfile?.cover_url || null,
          });
        }

        setArtists(merged);
        setReleases((releaseResult.data || []) as Release[]);
      } catch {
        // Keep the designed homepage available if live shelves are temporarily unavailable.
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadHome();
    return () => { active = false; };
  }, []);

  const featuredArtist = useMemo(() => {
    return artists.find((artist) => artist.id === homeArtistId)
      || artists.find((artist) => artist.stage_name.trim().toLowerCase() === "wayne35")
      || artists[0]
      || null;
  }, [artists, homeArtistId]);

  const artistRelease = useMemo(() => {
    if (!featuredArtist) return null;
    return releases.find((release) => release.artist_id === featuredArtist.id && release.submission_type === "song")
      || releases.find((release) => release.artist_id === featuredArtist.id)
      || null;
  }, [featuredArtist, releases]);

  const recentReleases = releases.slice(0, 4);
  const hasPersonalHomeArtist = Boolean(homeArtistId && featuredArtist?.id === homeArtistId);

  return (
    <main className="tmd-app-shell min-h-screen bg-black px-4 pb-32 pt-5 text-white sm:px-6">
      <div className="mx-auto max-w-6xl">
        <div className="flex justify-end pb-3"><NotificationSignal /></div>
        <section className="relative isolate min-h-[440px] overflow-hidden rounded-[30px] border border-white/10 bg-[#090909] sm:min-h-[500px]">
          {featuredArtist?.cover_url ? (
            <img src={featuredArtist.cover_url} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover object-center" />
          ) : (
            <div className="absolute inset-0 -z-20 bg-[radial-gradient(ellipse_at_78%_18%,rgba(220,38,38,.32),transparent_42%),linear-gradient(125deg,#251010,#090909_65%)]" />
          )}
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black via-black/75 to-black/15" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/15 to-black/10" />
          <div className="flex min-h-[440px] flex-col justify-end p-6 sm:min-h-[500px] sm:p-10 lg:p-12">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-red-500/35 bg-black/55 px-3 py-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                <span className="text-[9px] font-black tracking-[.28em] text-red-200">
                  {hasPersonalHomeArtist ? "YOUR HOME ARTIST" : "TMD HOME ARTIST SPOTLIGHT"}
                </span>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <h1 className="text-5xl font-black leading-none tracking-tight sm:text-7xl">{featuredArtist?.stage_name || "THE DISTRICT"}</h1>
                {featuredArtist && <VerifiedBadge className="h-7 w-7 sm:h-8 sm:w-8" label="Verified by The Members District" />}
              </div>
              <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-200 sm:text-base">
                {featuredArtist?.bio || "Your place for the artists, music, stories, and experiences shaping The Members District."}
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                {artistRelease?.submission_type === "song" ? (
                  <button type="button" onClick={() => { void latestAudioRef.current?.play(); }} className="inline-flex items-center justify-center rounded-full bg-red-600 px-6 py-3 text-xs font-black text-white transition hover:bg-red-500">▶ <span className="ml-2">Play Latest Release</span></button>
                ) : (
                  <Link href="/wayne35" className="inline-flex items-center justify-center rounded-full bg-red-600 px-6 py-3 text-xs font-black text-white transition hover:bg-red-500">Explore Music ↗</Link>
                )}
                <Link
                  href={featuredArtist?.id === "wayne35-featured" ? "/wayne35" : featuredArtist ? "/artists/" + featuredArtist.id : "/explore"}
                  className="inline-flex items-center justify-center rounded-full bg-red-600 px-6 py-3 text-xs font-black text-white transition hover:bg-red-500"
                >
                  Explore Artist <span className="ml-2">↗</span>
                </Link>
                <Link
                  href="/explore"
                  className="inline-flex items-center justify-center rounded-full border border-white/25 bg-black/45 px-6 py-3 text-xs font-bold text-white transition hover:border-red-400/60"
                >
                  {hasPersonalHomeArtist ? "Change Home Artist" : "Choose Your Home Artist"}
                </Link>
              </div>
              {artistRelease?.submission_type === "song" && (
                <audio ref={latestAudioRef} preload="none" className="mt-4 h-8 max-w-sm" src={"/api/releases/" + encodeURIComponent(artistRelease.id)}>Your browser does not support audio playback.</audio>
              )}
            </div>
          </div>
          {featuredArtist?.avatar_url && (
            <div className="absolute right-5 top-5 hidden h-20 w-20 overflow-hidden rounded-full border-2 border-white/70 shadow-2xl sm:block lg:right-8 lg:top-8 lg:h-24 lg:w-24">
              <img src={featuredArtist.avatar_url} alt={featuredArtist.stage_name + " profile"} className="h-full w-full object-cover" />
            </div>
          )}
        </section>

        <section className="mt-9">
          <div className="mb-5 flex items-end justify-between gap-3">
            <div>
              <p className="text-[9px] font-black tracking-[.32em] text-red-400">FIND YOUR WAY AROUND</p>
              <h2 className="mt-2 text-2xl font-black sm:text-3xl">The District Dashboard</h2>
            </div>
            <span className="hidden text-[10px] tracking-[.18em] text-zinc-500 sm:block">YOUR DISTRICT · YOUR CULTURE</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {shortcuts.map((item, index) => (
              <Link
                key={item.label}
                href={item.href}
                className="group relative flex min-h-[142px] flex-col justify-between overflow-hidden rounded-[22px] border border-white/10 bg-[#0b0b0b] p-4 transition hover:border-red-500/45 hover:bg-[#101010] sm:min-h-[166px] sm:p-5"
              >
                <span className="absolute -right-5 -top-7 text-7xl font-black text-white/[.035] transition group-hover:text-red-500/[.09]">{item.icon}</span>
                <div className="flex items-center justify-between">
                  <span className="text-2xl text-red-400">{item.icon}</span>
                  <span className="text-[9px] font-bold tracking-[.2em] text-zinc-600">0{index + 1}</span>
                </div>
                <div className="relative">
                  <h3 className="text-lg font-black sm:text-xl">{item.label}</h3>
                  <p className="mt-1 text-[11px] text-zinc-500">{item.detail}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section id="recently-added" className="mt-10 scroll-mt-24">
          <div className="mb-5 flex items-end justify-between gap-3">
            <div>
              <p className="text-[9px] font-black tracking-[.32em] text-red-400">FRESH INSIDE TMD</p>
              <h2 className="mt-2 text-2xl font-black sm:text-3xl">Recently Added</h2>
            </div>
            <Link href="/explore" className="text-xs font-bold text-red-300 hover:text-white">Explore all ↗</Link>
          </div>
          {loading ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((item) => <div key={item} className="h-40 animate-pulse rounded-2xl border border-white/10 bg-[#0b0b0b]" />)}
            </div>
          ) : recentReleases.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {recentReleases.map((release) => (
                <article key={release.id} className="overflow-hidden rounded-[20px] border border-white/10 bg-[#0b0b0b]">
                  <div className="relative flex aspect-[16/10] items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_70%_15%,rgba(220,38,38,.2),transparent_55%),linear-gradient(135deg,#191010,#080808)]">
                    <span className="text-5xl text-white/80">{release.submission_type === "song" ? "♫" : "▶"}</span>
                    <span className="absolute left-3 top-3 rounded-full border border-white/15 bg-black/65 px-2.5 py-1 text-[8px] font-black tracking-[.2em] text-zinc-200">
                      {release.submission_type === "song" ? "TMD MUSIC" : "TMD VIDEO"}
                    </span>
                  </div>
                  <div className="p-4">
                    <h3 className="truncate text-sm font-black">{release.title}</h3>
                    <p className="mt-1 text-[10px] text-zinc-500">Approved TMD release</p>
                    {release.submission_type === "song" && (
                      <audio controls preload="none" className="mt-3 h-8 w-full" src={"/api/releases/" + encodeURIComponent(release.id)}>
                        Your browser does not support audio playback.
                      </audio>
                    )}
                    {release.submission_type === "video" && (
                      <Link href="/explore" className="mt-3 inline-flex text-[10px] font-bold text-red-300">Watch in Explore ↗</Link>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-[22px] border border-white/10 bg-[#0b0b0b] px-5 py-8">
              <p className="text-base font-black">The next drop is on the way.</p>
              <p className="mt-2 text-sm leading-6 text-zinc-500">Approved music and videos will appear here as TMD adds them to the District.</p>
            </div>
          )}
        </section>

        <section className="mt-10 overflow-hidden rounded-[24px] border border-red-500/20 bg-[radial-gradient(ellipse_at_90%_0%,rgba(220,38,38,.16),transparent_42%),linear-gradient(135deg,#16090b,#080808_72%)] p-6 sm:flex sm:items-center sm:justify-between sm:gap-8 sm:p-8">
          <div>
            <p className="text-[9px] font-black tracking-[.3em] text-red-400">THE MEMBERS DISTRICT</p>
            <h2 className="mt-3 text-2xl font-black sm:text-3xl">More than music. Find your place.</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-400">Discover the roster, get closer to the culture, and be part of what TMD is building.</p>
          </div>
          <Link href="/district" className="mt-5 inline-flex shrink-0 rounded-full border border-red-500/40 bg-black px-5 py-3 text-xs font-black text-red-200 transition hover:border-red-400 hover:text-white sm:mt-0">
            Enter the District ↗
          </Link>
        </section>
      </div>
    </main>
  );
}
