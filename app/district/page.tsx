"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import TMDHomeSocialFeed from "@/components/TMDHomeSocialFeed";
import VerifiedBadge from "@/components/VerifiedBadge";
import { createClient } from "@/lib/supabase/client";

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
  created_at: string;
};
type Announcement = { id: string; title: string; body: string; created_at: string };

const tabs = [
  { id: "pulse", label: "The Pulse", mark: "◉" },
  { id: "artists", label: "Artists", mark: "✳" },
  { id: "music", label: "Music", mark: "♫" },
  { id: "experiences", label: "Experiences", mark: "⌁" },
  { id: "drops", label: "Drops", mark: "✦" },
] as const;
type DistrictTab = typeof tabs[number]["id"];

function SectionHeading({ eyebrow, title, href, action = "View all" }: { eyebrow: string; title: string; href?: string; action?: string }) {
  return <div className="mb-4 flex items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.3em] text-red-300">{eyebrow}</p><h2 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">{title}</h2></div>{href && <Link href={href} className="shrink-0 text-xs font-bold text-red-300 hover:text-white">{action} ↗</Link>}</div>;
}

export default function DistrictPage() {
  const [activeTab, setActiveTab] = useState<DistrictTab>("pulse");
  const [artists, setArtists] = useState<Artist[]>([]);
  const [releases, setReleases] = useState<Release[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let alive = true;
    async function load() {
      const db = createClient();
      if (!db) { if (alive) setLoading(false); return; }
      try {
        const [artistResult, releaseResult, announcementResult] = await Promise.all([
          db.from("artist_profiles").select("id,user_id,stage_name,bio,photo_url,cover_url").eq("status", "active").order("created_at", { ascending: false }).limit(24),
          db.from("submissions").select("id,artist_id,title,submission_type,created_at").eq("status", "approved").in("submission_type", ["song", "video"]).order("created_at", { ascending: false }).limit(12),
          db.from("announcements").select("id,title,body,created_at").eq("published", true).order("created_at", { ascending: false }).limit(6),
        ]);
        if (artistResult.error) throw artistResult.error;
        if (releaseResult.error) throw releaseResult.error;
        if (!alive) return;
        const rows = (artistResult.data || []) as Omit<Artist, "avatar_url">[];
        const ids = rows.map((artist) => artist.user_id).filter((id): id is string => Boolean(id));
        const profileResult = ids.length
          ? await db.from("member_profiles").select("user_id,avatar_url,cover_url").in("user_id", ids)
          : { data: [] as { user_id: string; avatar_url: string | null; cover_url: string | null }[] };
        const profileMap = new Map((profileResult.data || []).map((profile) => [profile.user_id, profile]));
        setArtists(rows.map((artist) => {
          const profile = profileMap.get(artist.user_id || "");
          return { ...artist, avatar_url: profile?.avatar_url || artist.photo_url, cover_url: profile?.cover_url || artist.cover_url };
        }));
        setReleases((releaseResult.data || []) as Release[]);
        setAnnouncements(announcementResult.data || []);
      } catch {
        if (alive) setNotice("Some District updates couldn't load. Try refreshing in a moment.");
      } finally {
        if (alive) setLoading(false);
      }
    }
    void load();
    return () => { alive = false; };
  }, []);

  const featured = artists.find((artist) => artist.stage_name.trim().toLowerCase() === "wayne35") || artists[0] || null;
  const featuredRelease = releases.find((release) => release.submission_type === "song") || null;
  const artistName = (id: string | null) => artists.find((artist) => artist.id === id)?.stage_name || "TMD Artist";
  const featuredHref = featured?.stage_name.toLowerCase() === "wayne35" ? "/wayne35" : featured ? "/artists/" + featured.id : "/explore";

  return (
    <main className="tmd-app-shell min-h-screen w-full overflow-x-clip bg-black px-4 pb-32 pt-5 text-white sm:px-6">
      <div className="mx-auto max-w-6xl">
        <header className="mb-5 flex items-center justify-between gap-3">
          <div><p className="text-[9px] font-black tracking-[.34em] text-red-300">THE MEMBERS DISTRICT</p><h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">THE DISTRICT<span className="text-red-400">.</span></h1></div>
          <Link href="/profile" className="rounded-full border border-white/15 bg-white/[.04] px-4 py-2.5 text-xs font-bold text-zinc-200 transition hover:border-red-400/40">Your profile ↗</Link>
        </header>

        <section className="relative isolate min-h-[330px] overflow-hidden rounded-[28px] border border-white/10 bg-[#0b0b0b] sm:min-h-[410px]">
          {featured?.cover_url ? <img src={featured.cover_url} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover object-center" /> : <div className="absolute inset-0 -z-20 bg-[radial-gradient(ellipse_at_80%_15%,rgba(220,38,38,.34),transparent_42%),linear-gradient(120deg,#241010,#080808_72%)]" />}
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/55 to-black/10" />
          <div className="flex min-h-[330px] flex-col justify-end p-6 sm:min-h-[410px] sm:p-9">
            <p className="text-[9px] font-black tracking-[.32em] text-red-300">INSIDE THE DISTRICT · RIGHT NOW</p>
            <div className="mt-3 flex items-center gap-3">
              <h2 className="text-4xl font-black leading-none tracking-tight sm:text-6xl">{featured?.stage_name || "CULTURE IN MOTION"}</h2>
              {featured && <VerifiedBadge className="h-6 w-6 sm:h-7 sm:w-7" label="Verified TMD artist" />}
            </div>
            <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-200">{featured?.bio || "Artists, music, conversations, and experiences from across The Members District."}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href={featuredHref} className="rounded-full bg-red-600 px-5 py-3 text-xs font-black text-white transition hover:bg-red-500">Step into the spotlight ↗</Link>
              <button type="button" onClick={() => setActiveTab("pulse")} className="rounded-full border border-white/25 bg-black/45 px-5 py-3 text-xs font-bold text-white hover:border-red-300/60">See what’s happening</button>
            </div>
          </div>
        </section>

        <nav aria-label="District sections" className="sticky top-0 z-30 -mx-4 mt-4 border-y border-white/10 bg-black/95 px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6">
          <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto">
            {tabs.map((tab) => <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} aria-pressed={activeTab === tab.id} className={"flex shrink-0 items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-black transition " + (activeTab === tab.id ? "border-red-500/50 bg-red-600 text-white shadow-[0_6px_24px_rgba(220,38,38,.18)]" : "border-white/10 bg-[#101010] text-zinc-400 hover:border-white/25 hover:text-white")}><span>{tab.mark}</span>{tab.label}</button>)}
          </div>
        </nav>

        {activeTab === "pulse" && <div className="mt-8 space-y-9">
          <section><SectionHeading eyebrow="THE DISTRICT DISPATCH" title="Thought Cards" action="Explore artists" href="/explore" /><p className="mb-5 max-w-2xl text-sm leading-6 text-zinc-400">Every thought gets its own collectible card. Swipe through the deck — the next voice could be anybody.</p><DistrictThoughtDeck /><div id="district-live-feed" className="mt-10 scroll-mt-24"><SectionHeading eyebrow="THE LIVE COMMUNITY" title="The District Feed" /><p className="mb-5 max-w-2xl text-sm leading-6 text-zinc-400">Photos, videos, statuses, and conversations. Every Dispatch thought lives here too.</p><TMDHomeSocialFeed /></div></section>
          <section><SectionHeading eyebrow="FRESH OFF THE DISTRICT" title="New music & releases" href="/music" /><ReleaseShelf releases={releases.slice(0, 4)} artistName={artistName} loading={loading} audioRef={audioRef} /></section>
          <QuickLinks setActiveTab={setActiveTab} />
        </div>}

        {activeTab === "artists" && <section className="mt-8"><SectionHeading eyebrow="MEET THE PEOPLE MOVING CULTURE" title="District artists" href="/explore" action="Explore all" /><p className="mb-5 text-sm leading-6 text-zinc-400">Get familiar with the voices, faces, and creative energy in the roster.</p>{loading ? <LoadingGrid /> : artists.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{artists.map((artist) => <Link key={artist.id} href={artist.stage_name.toLowerCase() === "wayne35" ? "/wayne35" : "/artists/" + artist.id} className="group overflow-hidden rounded-[22px] border border-white/10 bg-[#0c0c0c] transition hover:-translate-y-1 hover:border-red-400/40"><div className="relative aspect-[4/5] overflow-hidden bg-[radial-gradient(ellipse_at_70%_15%,rgba(220,38,38,.25),transparent_60%),#151010]">{artist.cover_url && <img src={artist.cover_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-65 transition duration-500 group-hover:scale-105" />}<div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/10" />{artist.avatar_url && <img src={artist.avatar_url} alt={artist.stage_name} className="absolute bottom-3 left-3 h-14 w-14 rounded-xl border border-white/30 object-cover shadow-xl" />}<span className="absolute right-3 top-3"><VerifiedBadge className="h-5 w-5" label="Verified TMD artist" /></span><div className="absolute bottom-4 left-[4.7rem] right-3"><h3 className="truncate text-base font-black">{artist.stage_name}</h3><p className="text-[10px] text-zinc-300">{artist.stage_name.toLowerCase() === "wayne35" ? "CEO / Founder" : "TMD Artist"}</p></div></div></Link>)}</div> : <EmptyState title="The roster is getting ready." body="Approved artist profiles will appear here as they join the District." href="/explore" action="Explore TMD" />}</section>}

        {activeTab === "music" && <section className="mt-8"><SectionHeading eyebrow="ON REPEAT IN THE DISTRICT" title="Music & releases" href="/music" action="Open TMD Music" /><p className="mb-5 text-sm leading-6 text-zinc-400">New sounds and approved releases from the TMD roster.</p><ReleaseShelf releases={releases} artistName={artistName} loading={loading} audioRef={audioRef} /><Link href="/music" className="mt-6 inline-flex rounded-full bg-red-600 px-5 py-3 text-xs font-black text-white hover:bg-red-500">Open the music experience ↗</Link></section>}

        {activeTab === "experiences" && <section className="mt-8"><SectionHeading eyebrow="MORE THAN WHAT'S ON SCREEN" title="Experiences" href="/series" action="Watch TMD Originals" /><div className="grid gap-3 sm:grid-cols-2"><Link href="/series" className="group relative min-h-[230px] overflow-hidden rounded-[24px] border border-white/10 bg-[radial-gradient(ellipse_at_80%_10%,rgba(220,38,38,.25),transparent_55%),linear-gradient(130deg,#201010,#090909)] p-6 transition hover:border-red-400/40"><p className="text-3xl text-red-300">▶</p><h3 className="mt-10 text-2xl font-black">TMD Originals</h3><p className="mt-2 max-w-sm text-sm leading-6 text-zinc-400">Series, stories, and real moments from inside the culture.</p><span className="mt-5 inline-block text-xs font-bold text-red-300">Watch now ↗</span></Link><div className="rounded-[24px] border border-white/10 bg-[#0d0d0d] p-6"><p className="text-[9px] font-black tracking-[.28em] text-red-300">DISTRICT BULLETIN</p><h3 className="mt-3 text-xl font-black">What's coming up</h3>{loading ? <p className="mt-4 text-sm text-zinc-500">Loading updates…</p> : announcements.length ? <div className="mt-4 space-y-4">{announcements.slice(0, 4).map((item) => <article key={item.id} className="border-t border-white/10 pt-3"><h4 className="text-sm font-bold">{item.title}</h4><p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-400">{item.body}</p></article>)}</div> : <p className="mt-4 text-sm leading-6 text-zinc-500">New pop-ups, showcases, and District announcements will appear here.</p>}</div></div></section>}

        {activeTab === "drops" && <section className="mt-8"><SectionHeading eyebrow="TMD GEAR · LIMITED RELEASES" title="The Drops" href="/closet" action="Enter the Closet" /><div className="relative mt-5 overflow-hidden rounded-[26px] border border-red-500/25 bg-[radial-gradient(ellipse_at_85%_5%,rgba(220,38,38,.25),transparent_45%),linear-gradient(120deg,#1a090b,#080808_72%)] p-7 sm:p-10"><p className="text-[9px] font-black tracking-[.32em] text-red-300">THE MEMBERS DISTRICT COLLECTION</p><h3 className="mt-3 text-3xl font-black sm:text-5xl">WEAR THE<br/><span className="text-red-300">DISTRICT.</span></h3><p className="mt-3 max-w-lg text-sm leading-6 text-zinc-300">Limited pieces, TMD essentials, and drops made for the culture. Step inside the Closet and see what’s on the rack.</p><Link href="/closet" className="mt-6 inline-flex rounded-full bg-red-600 px-6 py-3 text-xs font-black text-white transition hover:bg-red-500">Enter the TMD Closet ↗</Link></div></section>}

        {notice && <p role="status" className="mt-7 rounded-xl border border-red-300/15 bg-red-400/[.06] p-3 text-xs text-red-100/80">{notice}</p>}
        <footer className="mt-12 border-t border-white/10 pt-5 text-[9px] font-black tracking-[.28em] text-zinc-600">THE MEMBERS DISTRICT · A KILLA KEN FOLK EXPERIENCE</footer>
      </div>
    </main>
  );
}


type DispatchPost = {
  id: string;
  author_id: string;
  body: string | null;
  media_url: string | null;
  media_type: "image" | "video" | null;
  created_at: string;
  display_name: string;
  avatar_url: string | null;
  verified: boolean;
};

function DistrictThoughtDeck() {
  const [cards, setCards] = useState<DispatchPost[]>([]);
  const [index, setIndex] = useState(0);
  const [loadingCards, setLoadingCards] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const touchStart = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;
    async function loadCards() {
      const db = createClient();
      if (!db) { if (alive) setLoadingCards(false); return; }
      try {
        const { data: posts, error } = await db.from("posts")
          .select("id,author_id,body,media_url,media_type,created_at")
          .eq("status", "published")
          .order("created_at", { ascending: false })
          .limit(60);
        if (error) throw error;
        const authorIds = [...new Set((posts || []).map((post: any) => post.author_id))];
        const [{ data: profiles }, { data: artists }] = await Promise.all([
          authorIds.length ? db.from("member_profiles").select("user_id,display_name,avatar_url").in("user_id", authorIds) : Promise.resolve({ data: [] as any[] }),
          authorIds.length ? db.from("artist_profiles").select("user_id,stage_name,status").in("user_id", authorIds).eq("status", "active") : Promise.resolve({ data: [] as any[] }),
        ]);
        const profileMap = new Map((profiles || []).map((profile: any) => [profile.user_id, profile]));
        const artistMap = new Map((artists || []).map((artist: any) => [artist.user_id, artist]));
        const mapped = (posts || []).map((post: any) => {
          const profile: any = profileMap.get(post.author_id);
          const artist: any = artistMap.get(post.author_id);
          return {
            ...post,
            display_name: artist?.stage_name || profile?.display_name || "District Member",
            avatar_url: profile?.avatar_url || null,
            verified: Boolean(artist),
          } as DispatchPost;
        });
        // Shuffle individual posts, not artists: repeat appearances from one artist are intentional.
        for (let i = mapped.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [mapped[i], mapped[j]] = [mapped[j], mapped[i]];
        }
        if (alive) setCards(mapped);
      } catch {
        if (alive) setCards([]);
      } finally {
        if (alive) setLoadingCards(false);
      }
    }
    void loadCards();
    return () => { alive = false; };
  }, []);

  const current = cards[index];
  const move = (direction: number) => {
    if (!cards.length) return;
    setExpanded(false);
    setIndex((value) => (value + direction + cards.length) % cards.length);
  };

  if (loadingCards) return <div className="mx-auto aspect-[3/4] w-full max-w-[360px] animate-pulse rounded-[28px] border border-amber-200/20 bg-[#111]" />;
  if (!current) return <div className="rounded-[24px] border border-white/10 bg-[#0c0c0c] p-6"><p className="text-lg font-black">The deck is waiting for its first thought.</p><p className="mt-2 text-sm leading-6 text-zinc-400">When approved artists publish to the District, each post can become its own Dispatch card.</p></div>;

  return <div className="mx-auto w-full max-w-[440px]">
    <div className="mb-3 flex items-center justify-between text-[9px] font-black tracking-[.24em] text-amber-200/80">
      <span>TMD · DISTRICT DISPATCH</span><span>{String(index + 1).padStart(2, "0")} / {String(cards.length).padStart(2, "0")}</span>
    </div>
    <article
      className="relative overflow-hidden rounded-[26px] border-[3px] border-[#9a7538] bg-[linear-gradient(145deg,#d8bd7b,#6d4c20_18%,#21180f_42%,#9a7538_75%,#2a1c10)] p-[5px] shadow-[0_24px_70px_rgba(0,0,0,.65)]"
      onTouchStart={(event) => { touchStart.current = event.touches[0]?.clientX ?? null; }}
      onTouchEnd={(event) => {
        if (touchStart.current === null) return;
        const delta = (event.changedTouches[0]?.clientX ?? touchStart.current) - touchStart.current;
        if (Math.abs(delta) > 45) move(delta < 0 ? 1 : -1);
        touchStart.current = null;
      }}
    >
      <div className="rounded-[19px] border border-[#e5d29a]/70 bg-[linear-gradient(160deg,#f0e1b4,#b99a5d_22%,#e7d5a4_45%,#8c6b36)] p-[7px]">
        <div className="rounded-[13px] border border-[#3a2a16] bg-[#17120d] p-3 text-[#f4e8c9]">
          <div className="flex items-center justify-between gap-2 border-b border-[#b99a5d]/50 pb-2">
            <h3 className="flex min-w-0 items-center gap-1.5 truncate text-lg font-black tracking-tight">{current.verified&&<VerifiedBadge className="h-4 w-4" label="TMD verified artist"/>}<span className="truncate">{current.display_name}</span></h3>
            <span className="shrink-0 rounded-sm border border-[#c9a85d] px-2 py-1 text-[8px] font-black tracking-[.16em] text-[#e8cb83]">TMD RARE</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[8px] font-bold tracking-[.2em] text-[#d8bd7b]">
            <span>{current.verified ? "VERIFIED ARTIST" : "DISTRICT VOICE"}</span>
            <span>DISPATCH EDITION</span>
          </div>
          <div className="relative mt-2 aspect-[4/3] overflow-hidden border-[3px] border-[#b99a5d] bg-[radial-gradient(ellipse_at_50%_30%,rgba(180,35,35,.5),transparent_55%),linear-gradient(145deg,#30201a,#080808)] shadow-inner">
            {current.media_url && current.media_type === "image" ? <img src={current.media_url} alt="" className="h-full w-full object-cover" /> :
              current.media_url && current.media_type === "video" ? <video src={current.media_url} controls playsInline className="h-full w-full object-cover" /> :
              current.avatar_url ? <img src={current.avatar_url} alt={current.display_name} className="h-full w-full object-cover" /> :
              <div className="flex h-full items-center justify-center"><span className="text-6xl font-black tracking-tighter text-red-300/80">TMD</span></div>}
            <div className="pointer-events-none absolute inset-0 border border-white/10 shadow-[inset_0_0_35px_rgba(0,0,0,.5)]" />
          </div>
          <div className="mt-2 flex items-center justify-between text-[8px] font-black tracking-[.18em] text-[#d8bd7b]">
            <span>THOUGHT / CULTURE</span><span>{new Date(current.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</span>
          </div>
          <div className="mt-2 min-h-[116px] border border-[#9a7538]/80 bg-[linear-gradient(180deg,#e8d8b1,#cbb98f)] p-3 text-[#21180f] shadow-inner">
            <p className="text-[8px] font-black tracking-[.2em] text-[#77501e]">TODAY'S THOUGHT</p>
            <p className={"mt-2 whitespace-pre-wrap text-sm font-semibold leading-5 " + (!expanded ? "line-clamp-5" : "")}>{current.body || (current.media_type === "video" ? "A moment from the District." : "A visual from the District.")}</p>
            {(current.body || "").length > 170 && <button type="button" onClick={() => setExpanded(!expanded)} className="mt-2 text-[10px] font-black text-[#7b1e1e] underline">{expanded ? "Show less" : "Read full thought"}</button>}
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-[#b99a5d]/50 pt-2 text-[8px] font-black tracking-[.16em] text-[#d8bd7b]">
            <span>THE MEMBERS DISTRICT</span><span>COLLECT THE CULTURE</span>
          </div>
        </div>
      </div>
    </article>
    <div className="mt-4 flex items-center justify-between gap-3">
      <button type="button" onClick={() => move(-1)} className="rounded-full border border-white/15 bg-[#111] px-4 py-3 text-xs font-black text-white hover:border-red-400/50">← Previous</button>
      <a href="#district-live-feed" className="text-center text-[10px] font-black tracking-[.12em] text-red-300 hover:text-white">JOIN THE CONVERSATION ↗</a>
      <button type="button" onClick={() => move(1)} className="rounded-full border border-white/15 bg-[#111] px-4 py-3 text-xs font-black text-white hover:border-red-400/50">Next →</button>
    </div>
    <p className="mt-3 text-center text-[9px] tracking-[.14em] text-zinc-600">SWIPE THE DECK · EVERY POST IS ITS OWN CARD</p>
  </div>;
}

function ReleaseShelf({ releases, artistName, loading, audioRef }: { releases: Release[]; artistName: (id: string | null) => string; loading: boolean; audioRef: React.RefObject<HTMLAudioElement | null> }) {
  if (loading) return <LoadingGrid />;
  if (!releases.length) return <EmptyState title="The next release is loading." body="Approved TMD songs and videos will show here as they arrive." href="/music" action="Open TMD Music" />;
  return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{releases.map((release) => <article key={release.id} className="overflow-hidden rounded-[20px] border border-white/10 bg-[#0c0c0c]"><div className="flex aspect-[16/8] items-center justify-center bg-[radial-gradient(ellipse_at_70%_15%,rgba(220,38,38,.25),transparent_60%),linear-gradient(135deg,#1a1010,#080808)]"><span className="text-5xl text-red-200">{release.submission_type === "song" ? "♫" : "▶"}</span></div><div className="p-4"><p className="text-[9px] font-black tracking-[.2em] text-red-300">{release.submission_type === "song" ? "TMD MUSIC" : "TMD VIDEO"}</p><h3 className="mt-1 truncate text-sm font-black">{release.title}</h3><p className="mt-1 text-[10px] text-zinc-500">{artistName(release.artist_id)}</p>{release.submission_type === "song" ? <audio ref={audioRef} controls preload="none" className="mt-3 h-8 w-full" src={"/api/releases/" + encodeURIComponent(release.id)}>Audio playback is not supported.</audio> : <Link href="/explore" className="mt-3 inline-flex text-xs font-bold text-red-300">Watch in Explore ↗</Link>}</div></article>)}</div>;
}

function QuickLinks({ setActiveTab }: { setActiveTab: (tab: DistrictTab) => void }) {
  return <section><SectionHeading eyebrow="PICK YOUR NEXT MOVE" title="Explore the District" /><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[{label:"Meet the artists",tab:"artists" as const,mark:"✳"},{label:"Find your next track",tab:"music" as const,mark:"♫"},{label:"See what's coming",tab:"experiences" as const,mark:"⌁"},{label:"Shop TMD drops",tab:"drops" as const,mark:"✦"}].map((item)=><button key={item.tab} type="button" onClick={()=>setActiveTab(item.tab)} className="rounded-[20px] border border-white/10 bg-[#0c0c0c] p-4 text-left transition hover:border-red-400/40"><span className="text-2xl text-red-300">{item.mark}</span><p className="mt-3 text-sm font-black">{item.label}</p><span className="mt-2 inline-block text-[10px] font-bold text-red-300">Explore ↗</span></button>)}</div></section>;
}

function LoadingGrid() {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{[0,1,2].map((item)=><div key={item} className="aspect-[4/5] animate-pulse rounded-[22px] border border-white/10 bg-[#101010]" />)}</div>;
}
function EmptyState({ title, body, href, action }: { title: string; body: string; href: string; action: string }) {
  return <div className="rounded-[22px] border border-white/10 bg-[#0c0c0c] p-6"><h3 className="text-lg font-black">{title}</h3><p className="mt-2 max-w-lg text-sm leading-6 text-zinc-400">{body}</p><Link href={href} className="mt-4 inline-flex text-xs font-bold text-red-300">{action} ↗</Link></div>;
}
