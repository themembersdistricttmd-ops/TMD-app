"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import VerifiedBadge from "@/components/VerifiedBadge";

type Artist = { id: string; user_id: string | null; stage_name: string; bio: string | null; photo_url: string | null; cover_url: string | null; avatar_url: string | null };
type FeedPost = { id: string; author_id: string; body: string | null; media_url: string | null; media_type: "image" | "video" | null; created_at: string; location_name: string | null; artist_id: string; artist_name: string; avatar_url: string | null; verified: boolean; likes_count: number; comments_count: number; liked: boolean };
type Release = { id: string; artist_id: string | null; title: string; submission_type: "song" | "video"; file_url: string | null; created_at: string };
type EventItem = { id: string; title: string; description: string | null; location: string | null; event_date: string | null };
type Popup = { id: string; title: string; description: string | null; location: string | null; event_date: string | null; image_url: string | null };
type Merch = { id: string; title: string; description: string | null; price: number | null; image_url: string | null; product_url: string | null; drop_name: string | null; stock_quantity: number; is_featured: boolean };
type DistrictTab = "pulse" | "artists" | "music" | "events" | "drops";

const tabs: { id: DistrictTab; label: string; mark: string }[] = [
  { id: "pulse", label: "The Pulse", mark: "◉" },
  { id: "artists", label: "Artists", mark: "✳" },
  { id: "music", label: "Music", mark: "♫" },
  { id: "events", label: "Experiences", mark: "⌁" },
  { id: "drops", label: "Drops", mark: "✦" },
];

function dateLabel(value: string | null) {
  if (!value) return "Date to be announced";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date to be announced" : date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export default function DistrictPage() {
  const [tab, setTab] = useState<DistrictTab>("pulse");
  const [artists, setArtists] = useState<Artist[]>([]);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [releases, setReleases] = useState<Release[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [popups, setPopups] = useState<Popup[]>([]);
  const [merch, setMerch] = useState<Merch[]>([]);
  const [savedArtists, setSavedArtists] = useState<string[]>([]);
  const [interested, setInterested] = useState<string[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [busyPost, setBusyPost] = useState("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    try {
      setSavedArtists(JSON.parse(localStorage.getItem("tmd:district-saved-artists") || "[]"));
      setInterested(JSON.parse(localStorage.getItem("tmd:district-interested") || "[]"));
    } catch {
      setSavedArtists([]);
      setInterested([]);
    }

    const db = createClient();
    let active = true;
    const load = async () => {
      if (!db) {
        setNotice("The District is ready for you. Live content will appear when the connection is available.");
        setLoading(false);
        return;
      }
      try {
        const { data: authData } = await db.auth.getUser();
        const user = authData.user;
        if (!user) {
          window.location.href = "/login?next=%2Fdistrict";
          return;
        }
        if (!active) return;
        setCurrentUserId(user.id);

        const [artistResult, postResult, releaseResult, eventResult, popupResult, merchResult] = await Promise.all([
          db.from("artist_profiles").select("id,user_id,stage_name,bio,photo_url,cover_url").eq("status", "active").order("created_at", { ascending: false }),
          db.from("posts").select("id,author_id,body,media_url,media_type,location_name,created_at").eq("status", "published").order("created_at", { ascending: false }).limit(18),
          db.from("submissions").select("id,artist_id,title,submission_type,file_url,created_at").eq("status", "approved").order("created_at", { ascending: false }).limit(12),
          db.from("events").select("id,title,description,location,event_date").eq("status", "published").order("event_date", { ascending: true }).limit(8),
          db.from("pop_ups").select("id,title,description,location,event_date,image_url").eq("status", "published").order("event_date", { ascending: true }).limit(8),
          db.from("merch_items").select("id,title,description,price,image_url,product_url,drop_name,stock_quantity,is_featured").eq("status", "published").order("created_at", { ascending: false }).limit(12),
        ]);
        if (artistResult.error) throw artistResult.error;
        const artistRows = (artistResult.data || []) as Artist[];
        const userIds = [...new Set(artistRows.map(artist => artist.user_id).filter((id): id is string => Boolean(id)))];
        let memberRows: { user_id: string; avatar_url: string | null; cover_url: string | null }[] = [];
        if (userIds.length) {
          const profileResult = await db.from("member_profiles").select("user_id,avatar_url,cover_url").in("user_id", userIds);
          if (!profileResult.error) memberRows = profileResult.data || [];
        }
        const profileByUser = new Map(memberRows.map(profile => [profile.user_id, profile]));
        const nextArtists = artistRows.map(artist => ({
          ...artist,
          avatar_url: profileByUser.get(artist.user_id || "")?.avatar_url || artist.photo_url || null,
          cover_url: profileByUser.get(artist.user_id || "")?.cover_url || artist.cover_url || null,
        }));
        const artistByUser = new Map(nextArtists.filter(artist => artist.user_id).map(artist => [artist.user_id as string, artist]));
        const rawPosts = ((postResult.data || []) as any[]).filter(post => artistByUser.has(post.author_id));
        const postIds = rawPosts.map(post => post.id);
        let likeRows: any[] = [];
        let commentRows: any[] = [];
        let myLikeRows: any[] = [];
        if (postIds.length) {
          const [likesResult, commentsResult, myLikesResult] = await Promise.all([
            db.from("post_likes").select("post_id").in("post_id", postIds),
            db.from("post_comments").select("post_id").in("post_id", postIds),
            db.from("post_likes").select("post_id").eq("user_id", user.id).in("post_id", postIds),
          ]);
          likeRows = likesResult.data || [];
          commentRows = commentsResult.data || [];
          myLikeRows = myLikesResult.data || [];
        }
        const likeCounts = new Map<string, number>();
        likeRows.forEach(row => likeCounts.set(row.post_id, (likeCounts.get(row.post_id) || 0) + 1));
        const commentCounts = new Map<string, number>();
        commentRows.forEach(row => commentCounts.set(row.post_id, (commentCounts.get(row.post_id) || 0) + 1));
        const likedIds = new Set(myLikeRows.map(row => row.post_id));
        const nextPosts = rawPosts.map(post => {
          const artist = artistByUser.get(post.author_id)!;
          return {
            ...post,
            artist_id: artist.id,
            artist_name: artist.stage_name,
            avatar_url: artist.avatar_url || artist.photo_url,
            verified: true,
            likes_count: likeCounts.get(post.id) || 0,
            comments_count: commentCounts.get(post.id) || 0,
            liked: likedIds.has(post.id),
          };
        });
        if (!active) return;
        setArtists(nextArtists);
        setPosts(nextPosts);
        setReleases((releaseResult.data || []) as Release[]);
        setEvents(eventResult.data || []);
        setPopups(popupResult.data || []);
        setMerch(merchResult.data || []);
        if (postResult.error || releaseResult.error || eventResult.error || popupResult.error || merchResult.error) {
          setNotice("Some District shelves are still being stocked. The content that is available is ready to explore.");
        }
      } catch {
        if (active) setNotice("The District couldn't load every live shelf. Please refresh in a moment.");
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    const channel = db?.channel("tmd-district-live-pulse")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "posts" }, () => { if (active) void load(); })
      .subscribe();
    const refresh = () => { if (active && document.visibilityState === "visible") void load(); };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      if (db && channel) void db.removeChannel(channel);
    };
  }, []);

  const artistNames = useMemo(() => new Map(artists.map(artist => [artist.id, artist.stage_name])), [artists]);
  const featuredPost = posts[0] || null;
  const featuredArtist = featuredPost ? artists.find(artist => artist.id === featuredPost.artist_id) || null : artists[0] || null;
  const songs = releases.filter(item => item.submission_type === "song" && item.file_url);
  const videos = releases.filter(item => item.submission_type === "video" && item.file_url);
  const upcoming = [...events, ...popups.map(item => ({ ...item, id: "popup-" + item.id }))].slice(0, 5);

  function toggleSavedArtist(id: string) {
    setSavedArtists(current => {
      const next = current.includes(id) ? current.filter(value => value !== id) : [...current, id];
      localStorage.setItem("tmd:district-saved-artists", JSON.stringify(next));
      return next;
    });
  }

  function toggleInterest(id: string) {
    setInterested(current => {
      const next = current.includes(id) ? current.filter(value => value !== id) : [...current, id];
      localStorage.setItem("tmd:district-interested", JSON.stringify(next));
      return next;
    });
  }

  async function toggleLike(post: FeedPost) {
    if (!currentUserId || busyPost === post.id) return;
    const db = createClient();
    if (!db) return;
    const nextLiked = !post.liked;
    setBusyPost(post.id);
    setPosts(current => current.map(item => item.id === post.id ? { ...item, liked: nextLiked, likes_count: Math.max(0, item.likes_count + (nextLiked ? 1 : -1)) } : item));
    const result = nextLiked
      ? await db.from("post_likes").insert({ post_id: post.id, user_id: currentUserId })
      : await db.from("post_likes").delete().eq("post_id", post.id).eq("user_id", currentUserId);
    if (result.error) {
      setPosts(current => current.map(item => item.id === post.id ? { ...item, liked: !nextLiked, likes_count: Math.max(0, item.likes_count + (nextLiked ? -1 : 1)) } : item));
    }
    setBusyPost("");
  }

  return (
    <main className="tmd-app-shell min-h-screen bg-black px-4 pb-32 pt-5 text-white sm:px-6">
      <div className="mx-auto max-w-6xl">
        <header className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <p className="text-[9px] font-black tracking-[.32em] text-red-300">THE MEMBERS DISTRICT</p>
            <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">THE DISTRICT</h1>
          </div>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-2 rounded-full border border-red-300/20 bg-red-400/[.06] px-3 py-2 text-[9px] font-black tracking-widest text-red-100"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-400" /> LIVE</span>
            <Link href="/profile" aria-label="Open your profile" className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/[.04] text-sm font-black">↗</Link>
          </div>
        </header>

        <section className="relative mt-5 min-h-[310px] overflow-hidden rounded-[28px] border border-white/10 bg-[#111] sm:min-h-[370px]">
          {featuredPost?.media_url && featuredPost.media_type === "image" ? (
            <img src={featuredPost.media_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-45" />
          ) : featuredArtist?.cover_url ? (
            <img src={featuredArtist.cover_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-45" />
          ) : (
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_15%,rgba(229,57,69,.28),transparent_48%),linear-gradient(125deg,#1d1011,#080808_70%)]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/70 to-black/15" />
          <div className="relative flex min-h-[310px] flex-col justify-end p-6 sm:min-h-[370px] sm:p-9">
            <p className="text-[9px] font-black tracking-[.32em] text-red-300">YOUR PEOPLE. YOUR SOUND. YOUR DISTRICT.</p>
            <h2 className="mt-3 max-w-2xl text-4xl font-black leading-[.98] tracking-tight sm:text-6xl">STEP INSIDE<br /><span className="text-red-300">THE CULTURE.</span></h2>
            <p className="mt-3 text-xs text-zinc-300 sm:text-sm">{featuredArtist ? "Right now with " + featuredArtist.stage_name : "Artists, music and experiences from across TMD."} <span className="text-zinc-500">·</span> {posts.length} fresh posts</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" onClick={() => setTab("pulse")} className="rounded-full bg-red-500 px-5 py-3 text-xs font-black text-white transition hover:bg-red-400">Explore the pulse</button>
              <button type="button" onClick={() => setTab("artists")} className="rounded-full border border-white/25 bg-black/35 px-5 py-3 text-xs font-bold text-white transition hover:border-red-300/60">Meet the roster</button>
            </div>
          </div>
          <div className="absolute right-4 top-4 hidden gap-2 sm:flex">
            <div className="rounded-2xl border border-white/15 bg-black/45 px-4 py-3 backdrop-blur"><p className="text-xl font-black">{artists.length}</p><p className="text-[8px] font-bold tracking-widest text-zinc-400">ARTISTS</p></div>
            <div className="rounded-2xl border border-white/15 bg-black/45 px-4 py-3 backdrop-blur"><p className="text-xl font-black">{songs.length + videos.length}</p><p className="text-[8px] font-bold tracking-widest text-zinc-400">RELEASES</p></div>
          </div>
        </section>

        <nav aria-label="District destinations" className="sticky top-0 z-30 -mx-4 mt-5 flex gap-2 overflow-x-auto border-b border-white/10 bg-black/90 px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6">
          {tabs.map(item => (
            <button key={item.id} type="button" onClick={() => setTab(item.id)} aria-pressed={tab === item.id} className={"flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold transition " + (tab === item.id ? "bg-red-500 text-white shadow-[0_6px_24px_rgba(229,57,69,.2)]" : "border border-white/10 bg-white/[.04] text-zinc-300 hover:border-red-300/30 hover:text-white")}>
              <span>{item.mark}</span>{item.label}
            </button>
          ))}
        </nav>

        {notice && <p role="status" className="mt-4 rounded-xl border border-red-300/15 bg-red-400/[.06] p-3 text-xs text-red-100/80">{notice}</p>}
        {loading && <div className="grid gap-3 py-10 sm:grid-cols-3"><div className="h-32 animate-pulse rounded-2xl bg-white/[.04]" /><div className="h-32 animate-pulse rounded-2xl bg-white/[.04]" /><div className="h-32 animate-pulse rounded-2xl bg-white/[.04]" /></div>}

        {!loading && tab === "pulse" && (
          <div className="mt-7 space-y-9">
            <section>
              <div className="mb-4 flex items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.28em] text-red-300">THE PEOPLE MOVING TMD</p><h2 className="mt-1 text-xl font-black sm:text-2xl">Inside the District</h2></div><button type="button" onClick={() => setTab("artists")} className="text-[10px] font-bold text-red-200">Full roster ↗</button></div>
              {artists.length ? <div className="flex gap-4 overflow-x-auto pb-2">{artists.slice(0, 12).map(artist => (
                <Link key={artist.id} href={artist.id === "wayne35-featured" ? "/wayne35" : "/artists/" + artist.id} className="group flex w-[76px] shrink-0 flex-col items-center gap-2">
                  <span className="h-[66px] w-[66px] rounded-full bg-gradient-to-br from-red-400 via-red-700 to-red-950 p-[2px] transition group-hover:scale-105"><span className="block h-full w-full overflow-hidden rounded-full border-2 border-black bg-[#171717]">{artist.avatar_url ? <img src={artist.avatar_url} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-lg font-black">{artist.stage_name.slice(0, 1)}</span>}</span></span>
                  <span className="flex max-w-full items-center gap-1 text-center text-[10px] font-bold text-zinc-200"><span className="truncate">{artist.stage_name}</span><VerifiedBadge className="h-3 w-3 shrink-0" label="TMD verified artist" /></span>
                </Link>
              ))}</div> : <p className="text-xs text-zinc-500">The artist lineup is being prepared.</p>}
            </section>

            <section>
              <div className="mb-4 flex items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.28em] text-red-300">LIVE FROM THE ROSTER</p><h2 className="mt-1 text-xl font-black sm:text-2xl">The Pulse</h2></div><span className="rounded-full border border-white/10 px-3 py-1 text-[9px] text-zinc-400">{posts.length} POSTS</span></div>
              {posts.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{posts.slice(0, 9).map(post => <article key={post.id} className="overflow-hidden rounded-[22px] border border-white/10 bg-[#0c0c0c] transition hover:border-red-300/30">
                <div className="flex items-center gap-3 p-3"><Link href={post.artist_id === "wayne35-featured" ? "/wayne35" : "/artists/" + post.artist_id} className="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-white/10 bg-zinc-900">{post.avatar_url ? <img src={post.avatar_url} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-xs font-black">{post.artist_name.slice(0, 1)}</span>}</Link><div className="min-w-0 flex-1"><Link href={post.artist_id === "wayne35-featured" ? "/wayne35" : "/artists/" + post.artist_id} className="flex items-center gap-1 text-xs font-black text-white"><span className="truncate">{post.artist_name}</span><VerifiedBadge className="h-3.5 w-3.5 shrink-0" label="TMD verified artist" /></Link><p className="text-[9px] text-zinc-500">{dateLabel(post.created_at)}{post.location_name ? " · " + post.location_name : ""}</p></div><span className="text-[9px] font-bold tracking-widest text-red-300">TMD</span></div>
                {post.media_url ? (post.media_type === "video" ? <video src={post.media_url} controls playsInline preload="metadata" className="aspect-[4/3] w-full bg-black object-cover" /> : <img src={post.media_url} alt={post.body || "Artist post"} loading="lazy" className="aspect-[4/3] w-full bg-black object-cover" />) : <div className="flex aspect-[4/3] items-center justify-center bg-[radial-gradient(ellipse_at_70%_15%,rgba(229,57,69,.2),transparent_55%),#101010] px-6 text-center"><p className="line-clamp-5 text-sm font-semibold leading-6 text-zinc-200">{post.body || "A new moment from the District."}</p></div>}
                {post.body && post.media_url && <p className="line-clamp-2 px-4 pt-3 text-xs leading-5 text-zinc-300">{post.body}</p>}
                <div className="flex items-center gap-4 border-t border-white/10 px-4 py-3"><button type="button" disabled={busyPost === post.id} onClick={() => void toggleLike(post)} aria-pressed={post.liked} className={"text-xs font-bold " + (post.liked ? "text-red-300" : "text-zinc-300")}>{post.liked ? "♥" : "♡"} {post.likes_count}</button><Link href={post.artist_id === "wayne35-featured" ? "/wayne35" : "/artists/" + post.artist_id} className="text-xs text-zinc-400">◯ {post.comments_count} comments</Link><Link href={post.artist_id === "wayne35-featured" ? "/wayne35" : "/artists/" + post.artist_id} className="ml-auto text-[10px] font-bold text-red-200">Profile ↗</Link></div>
              </article>)}</div> : <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center"><p className="font-bold">The next moment starts here.</p><p className="mt-2 text-xs text-zinc-500">New posts from approved TMD artists will show up in this live shelf.</p></div>}
            </section>

            <section>
              <div className="mb-4 flex items-end justify-between"><div><p className="text-[9px] font-black tracking-[.28em] text-red-300">NEW ON THE SOUNDTRACK</p><h2 className="mt-1 text-xl font-black sm:text-2xl">Fresh releases</h2></div><button type="button" onClick={() => setTab("music")} className="text-[10px] font-bold text-red-200">Open music ↗</button></div>
              <div className="flex snap-x gap-3 overflow-x-auto pb-2">{songs.slice(0, 6).map(song => <article key={song.id} className="w-[78%] min-w-[78%] snap-start rounded-2xl border border-white/10 bg-[#101010] p-4 sm:w-[42%] sm:min-w-[42%]"><div className="flex items-center gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[radial-gradient(ellipse_at_70%_15%,rgba(229,57,69,.28),transparent_65%),#171010] text-2xl">♫</span><div className="min-w-0"><h3 className="truncate text-sm font-black">{song.title}</h3><p className="mt-1 truncate text-[10px] text-zinc-500">{artistNames.get(song.artist_id || "") || "TMD Artist"}</p></div></div><audio controls preload="none" className="mt-4 h-8 w-full" src={"/api/releases/" + encodeURIComponent(song.id)}>Your browser does not support audio playback.</audio></article>)}</div>
              {!songs.length && <button type="button" onClick={() => setTab("music")} className="rounded-xl border border-white/10 px-4 py-3 text-xs font-bold text-zinc-300">Explore the TMD music catalog ↗</button>}
            </section>

            <section className="rounded-[24px] border border-red-300/20 bg-[radial-gradient(ellipse_at_90%_0%,rgba(229,57,69,.14),transparent_45%),#0c0c0c] p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.28em] text-red-300">BEYOND THE SCREEN</p><h2 className="mt-1 text-xl font-black">What's coming up</h2></div><button type="button" onClick={() => setTab("events")} className="text-[10px] font-bold text-red-200">See experiences ↗</button></div>
              {upcoming.length ? <div className="mt-4 flex gap-3 overflow-x-auto pb-1">{upcoming.map(item => <article key={item.id} className="w-[78%] min-w-[78%] rounded-xl border border-white/10 bg-black/45 p-4 sm:w-[42%] sm:min-w-[42%]"><p className="text-[9px] font-black tracking-widest text-red-200">{item.id.startsWith("popup-") ? "TMD POP-UP" : "DISTRICT EVENT"}</p><h3 className="mt-2 text-sm font-black">{item.title}</h3><p className="mt-2 text-[10px] text-zinc-400">{dateLabel(item.event_date)}{item.location ? " · " + item.location : ""}</p><button type="button" onClick={() => toggleInterest(item.id)} className="mt-3 rounded-full border border-white/15 px-3 py-2 text-[10px] font-bold">{interested.includes(item.id) ? "Saved ✓" : "Keep me posted"}</button></article>)}</div> : <p className="mt-4 text-xs text-zinc-500">New TMD events and pop-ups will appear here as they're announced.</p>}
            </section>

            <section>
              <div className="mb-4"><p className="text-[9px] font-black tracking-[.28em] text-red-300">YOUR DISTRICT KEYS</p><h2 className="mt-1 text-xl font-black">More than a membership.</h2></div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[["✦","One-of-one drops","Limited TMD pieces"],["◎","Member appreciation","Quarterly surprises"],["⌁","Show access","Member event savings"],["＋","Real experiences","Pop-ups and gatherings"]].map(([mark,title,detail]) => <div key={title} className="rounded-2xl border border-white/10 bg-[#101010] p-4"><span className="text-xl text-red-300">{mark}</span><h3 className="mt-3 text-xs font-black">{title}</h3><p className="mt-1 text-[10px] leading-4 text-zinc-500">{detail}</p></div>)}
              </div>
            </section>
          </div>
        )}

        {!loading && tab === "artists" && <section className="mt-7"><div className="mb-5"><p className="text-[9px] font-black tracking-[.28em] text-red-300">THE ROSTER</p><h2 className="mt-1 text-2xl font-black">Meet your people.</h2></div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{artists.map(artist => <article key={artist.id} className="overflow-hidden rounded-[22px] border border-white/10 bg-[#101010]"><div className="relative h-32 bg-[radial-gradient(ellipse_at_70%_20%,rgba(229,57,69,.2),transparent_55%),#171010]">{artist.cover_url && <img src={artist.cover_url} alt="" className="h-full w-full object-cover" />}<div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" /></div><div className="relative px-4 pb-4"><div className="-mt-9 h-[68px] w-[68px] overflow-hidden rounded-full border-4 border-[#101010] bg-zinc-900">{artist.avatar_url ? <img src={artist.avatar_url} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-xl font-black">{artist.stage_name.slice(0, 1)}</span>}</div><div className="mt-3 flex items-center gap-1"><h3 className="text-base font-black">{artist.stage_name}</h3><VerifiedBadge className="h-4 w-4" label="TMD verified artist" /></div><p className="mt-2 line-clamp-2 min-h-9 text-xs leading-5 text-zinc-400">{artist.bio || "Artist in The Members District."}</p><div className="mt-4 flex gap-2"><Link href={artist.id === "wayne35-featured" ? "/wayne35" : "/artists/" + artist.id} className="rounded-full bg-white px-4 py-2.5 text-[10px] font-black text-black">Visit profile</Link><button type="button" onClick={() => toggleSavedArtist(artist.id)} aria-pressed={savedArtists.includes(artist.id)} className="rounded-full border border-white/15 px-4 py-2.5 text-[10px] font-bold">{savedArtists.includes(artist.id) ? "Saved ✓" : "Save artist"}</button></div></div></article>)}</div>{!artists.length && <p className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-xs text-zinc-500">The roster is being prepared.</p>}</section>}

        {!loading && tab === "music" && <section className="mt-7"><div className="mb-5"><p className="text-[9px] font-black tracking-[.28em] text-red-300">THE SOUND</p><h2 className="mt-1 text-2xl font-black">Made in the District.</h2></div><div className="grid gap-3 sm:grid-cols-2">{releases.map(item => <article key={item.id} className="rounded-2xl border border-white/10 bg-[#101010] p-4"><div className="flex items-center gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[radial-gradient(ellipse_at_70%_15%,rgba(229,57,69,.25),transparent_65%),#171010] text-2xl">{item.submission_type === "song" ? "♫" : "▶"}</span><div className="min-w-0 flex-1"><h3 className="truncate text-sm font-black">{item.title}</h3><p className="mt-1 truncate text-[10px] text-zinc-500">{artistNames.get(item.artist_id || "") || "TMD Artist"} · {item.submission_type === "song" ? "Music" : "Video"}</p></div></div>{item.submission_type === "song" ? <audio controls preload="none" className="mt-4 h-8 w-full" src={"/api/releases/" + encodeURIComponent(item.id)}>Your browser does not support audio playback.</audio> : <Link href="/explore" className="mt-4 inline-flex text-[10px] font-bold text-red-200">Watch in Explore ↗</Link>}</article>)}</div>{!releases.length && <p className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-xs text-zinc-500">The next release is on the way.</p>}</section>}

        {!loading && tab === "events" && <section className="mt-7"><div className="mb-5"><p className="text-[9px] font-black tracking-[.28em] text-red-300">OUT IN THE WORLD</p><h2 className="mt-1 text-2xl font-black">Experiences worth showing up for.</h2></div><div className="grid gap-3 sm:grid-cols-2">{events.map(item => <article key={item.id} className="rounded-2xl border border-white/10 bg-[#101010] p-5"><p className="text-[9px] font-black tracking-widest text-red-200">DISTRICT EVENT</p><h3 className="mt-3 text-lg font-black">{item.title}</h3><p className="mt-2 line-clamp-2 text-xs leading-5 text-zinc-400">{item.description}</p><p className="mt-4 text-[10px] text-zinc-300">{dateLabel(item.event_date)}{item.location ? " · " + item.location : ""}</p><button type="button" onClick={() => toggleInterest(item.id)} className="mt-4 rounded-full border border-white/15 px-4 py-2.5 text-[10px] font-bold">{interested.includes(item.id) ? "Saved ✓" : "Keep me posted"}</button></article>)}{popups.map(item => <article key={item.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#101010]">{item.image_url && <img src={item.image_url} alt={item.title} className="h-40 w-full object-cover" />}<div className="p-5"><p className="text-[9px] font-black tracking-widest text-red-200">TMD POP-UP</p><h3 className="mt-3 text-lg font-black">{item.title}</h3><p className="mt-2 line-clamp-2 text-xs leading-5 text-zinc-400">{item.description}</p><p className="mt-4 text-[10px] text-zinc-300">{dateLabel(item.event_date)}{item.location ? " · " + item.location : ""}</p><button type="button" onClick={() => toggleInterest("popup-" + item.id)} className="mt-4 rounded-full border border-white/15 px-4 py-2.5 text-[10px] font-bold">{interested.includes("popup-" + item.id) ? "Saved ✓" : "Keep me posted"}</button></div></article>)}</div>{!events.length && !popups.length && <p className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-xs text-zinc-500">The next TMD link-up is being planned.</p>}</section>}

        {!loading && tab === "drops" && <section className="mt-7"><div className="mb-5"><p className="text-[9px] font-black tracking-[.28em] text-red-300">THE DISTRICT STORE</p><h2 className="mt-1 text-2xl font-black">Limited pieces. District history.</h2></div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{merch.map(item => <article key={item.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#101010]">{item.image_url ? <img src={item.image_url} alt={item.title} className="aspect-square w-full object-cover" /> : <div className="flex aspect-square items-center justify-center bg-[radial-gradient(ellipse_at_70%_15%,rgba(229,57,69,.2),transparent_60%),#111] text-4xl font-black tracking-widest text-zinc-500">TMD</div>}<div className="p-4">{item.drop_name && <p className="text-[9px] font-black tracking-widest text-red-200">{item.drop_name}</p>}<h3 className="mt-2 text-base font-black">{item.title}</h3><p className="mt-2 line-clamp-2 text-xs text-zinc-400">{item.description}</p><div className="mt-4 flex items-center justify-between gap-3"><span className="text-sm font-black">{item.price == null ? "Coming soon" : "$" + Number(item.price).toFixed(2)}</span>{item.product_url && item.stock_quantity > 0 ? <a href={item.product_url} target="_blank" rel="noreferrer" className="rounded-full bg-white px-4 py-2.5 text-[10px] font-black text-black">View drop ↗</a> : <span className="text-[9px] font-bold text-zinc-500">{item.stock_quantity === 0 ? "SOLD OUT" : "COMING SOON"}</span>}</div></div></article>)}</div>{!merch.length && <p className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-xs text-zinc-500">The next TMD drop is being prepared.</p>}</section>}

        <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5"><p className="text-[9px] font-black tracking-[.25em] text-zinc-600">A KILLA KEN FOLK EXPERIENCE</p><Link href="/explore" className="text-[10px] font-bold text-red-200">Explore more of TMD ↗</Link></footer>
      </div>
    </main>
  );
}
