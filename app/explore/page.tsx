"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import VerifiedBadge from "@/components/VerifiedBadge";
import TMDAdSlot from "@/components/TMDAdSlot";

type Artist = { id: string; stage_name: string; bio: string | null; photo_url: string | null; avatar_url?: string | null; cover_url?: string | null; user_id?: string | null };
type EventItem = { id: string; title: string; description: string | null; location: string | null; event_date: string | null; image_url: string | null };
type Announcement = { id: string; title: string; body: string; created_at: string };
type Submission = { id: string; artist_id: string | null; title: string; submission_type: "song" | "video"; file_url: string | null; created_at: string };
type Popup = { id: string; title: string; description: string | null; location: string | null; event_date: string | null; image_url: string | null };
type Merch = { id: string; title: string; description: string | null; price: number | null; image_url: string | null; product_url: string | null; drop_name: string | null; stock_quantity: number; size_options: string[]; color_options: string[]; is_featured: boolean };
type FeedPost = { id:string; author_id:string; body:string|null; media_url:string|null; media_type:"image"|"video"|null; created_at:string; location_name:string|null; artist_id:string; artist_name:string; avatar_url:string|null; likes_count:number; comments_count:number; liked:boolean };
type Tab = "home" | "artists" | "sound" | "music" | "videos" | "events" | "popups" | "merch" | "updates";

const tabs: { id: Tab; label: string }[] = [
  { id: "home", label: "For You" }, { id: "artists", label: "Artists" }, { id: "sound", label: "The Sound" }, { id: "music", label: "Music" },
  { id: "videos", label: "Videos" }, { id: "events", label: "Events" }, { id: "popups", label: "Pop-ups" },
  { id: "merch", label: "Merch" }, { id: "updates", label: "Updates" },
];

export default function ExploreDistrictPage() {
  const [tab, setTab] = useState<Tab>("home");
  const [artists, setArtists] = useState<Artist[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [popups, setPopups] = useState<Popup[]>([]);
  const [merch, setMerch] = useState<Merch[]>([]);
  const [feedPosts, setFeedPosts] = useState<FeedPost[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [saved, setSaved] = useState<string[]>([]);
  const [eventInterests, setEventInterests] = useState<string[]>([]);
  const [popupInterests, setPopupInterests] = useState<string[]>([]);
  const [homeArtist, setHomeArtist] = useState("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    try {
      setSaved(JSON.parse(localStorage.getItem("tmd:saved") || "[]"));
      setEventInterests(JSON.parse(localStorage.getItem("tmd:event-interests") || "[]"));
      setPopupInterests(JSON.parse(localStorage.getItem("tmd:popup-interests") || "[]"));
      setHomeArtist(localStorage.getItem("tmd:home-artist") || "");
    } catch { /* Local preferences can be reset without affecting account data. */ }
    let active = true;
    const db = createClient();
    async function load() {
      try {
        if (!db) {
          if (active) setNotice("The District preview is available. Connect Supabase in Vercel to load live artists, releases and events.");
          return;
        }
        const results = await Promise.all([
          db.from("artist_profiles").select("id,user_id,stage_name,bio,photo_url,cover_url").eq("status", "active").order("created_at", { ascending: false }),
          db.from("events").select("id,title,description,location,event_date,image_url").eq("status", "published").order("event_date", { ascending: true }),
          db.from("announcements").select("id,title,body,created_at").eq("published", true).order("created_at", { ascending: false }),
          db.from("submissions").select("id,artist_id,title,submission_type,file_url,created_at").eq("status", "approved").order("created_at", { ascending: false }),
          db.from("pop_ups").select("id,title,description,location,event_date,image_url").eq("status", "published").order("event_date", { ascending: true }),
          db.from("merch_items").select("id,title,description,price,image_url,product_url,drop_name,stock_quantity,size_options,color_options,is_featured").eq("status", "published").order("created_at", { ascending: false }),
          db.from("posts").select("id,author_id,body,media_url,media_type,location_name,created_at").eq("status", "published").order("created_at", { ascending: false }).limit(12),
        ]);
        if (!active) return;
        if (results[0].error) throw results[0].error;
        const dbArtists = (results[0].data || []) as Artist[];
        const artistUserIds = [...new Set(dbArtists.map(artist => artist.user_id).filter((id): id is string => Boolean(id)))];
        let memberProfiles: { user_id: string; avatar_url: string | null; cover_url: string | null; username?: string | null }[] = [];
        if (artistUserIds.length) {
          const { data: profileImages, error: profileImagesError } = await db
            .from("member_profiles")
            .select("user_id,username,avatar_url,cover_url")
            .in("user_id", artistUserIds);
          if (!profileImagesError) memberProfiles = profileImages || [];
        }
        const profileImagesByUser = new Map(memberProfiles.map(profile => [profile.user_id, profile]));
        const artistsWithImages = dbArtists.map(artist => ({
          ...artist,
          avatar_url: profileImagesByUser.get(artist.user_id || "")?.avatar_url || artist.photo_url || null,
          cover_url: profileImagesByUser.get(artist.user_id || "")?.cover_url || artist.cover_url || null,
        }));
        setArtists(artistsWithImages);
        const { data: authData } = await db.auth.getUser();
        const signedInUserId = authData.user?.id || null;
        setCurrentUserId(signedInUserId);
        const rawFeed = (results[6].data || []) as Omit<FeedPost,"artist_id"|"artist_name"|"avatar_url"|"likes_count"|"comments_count"|"liked">[];
        const artistByUser = new Map(artistsWithImages.filter(a=>a.user_id).map(a=>[a.user_id as string,a]));
        const visibleFeed = rawFeed.filter(post=>artistByUser.has(post.author_id));
        const feedIds = visibleFeed.map(post=>post.id);
        const [{data:feedLikes},{data:feedComments},{data:myFeedLikes}] = feedIds.length ? await Promise.all([
          db.from("post_likes").select("post_id").in("post_id",feedIds),
          db.from("post_comments").select("post_id").in("post_id",feedIds),
          signedInUserId ? db.from("post_likes").select("post_id").eq("user_id",signedInUserId).in("post_id",feedIds) : Promise.resolve({data:[]}),
        ]) : [{data:[]},{data:[]},{data:[]}];
        const likeCounts = new Map<string,number>();
        (feedLikes||[]).forEach(row=>likeCounts.set(row.post_id,(likeCounts.get(row.post_id)||0)+1));
        const commentCounts = new Map<string,number>();
        (feedComments||[]).forEach(row=>commentCounts.set(row.post_id,(commentCounts.get(row.post_id)||0)+1));
        const likedIds = new Set((myFeedLikes||[]).map(row=>row.post_id));
        setFeedPosts(visibleFeed.map(post=>{
          const artist=artistByUser.get(post.author_id)!;
          return {...post,artist_id:artist.id,artist_name:artist.stage_name,avatar_url:artist.avatar_url||artist.photo_url,likes_count:likeCounts.get(post.id)||0,comments_count:commentCounts.get(post.id)||0,liked:likedIds.has(post.id)};
        }));
        setEvents(results[1].data || []);
        setAnnouncements(results[2].data || []);
        setSubmissions(results[3].data || []);
        if (results[4].error || results[5].error) setNotice("Pop-up and gear shelves are ready for TMD listings. Apply the latest TMD database update to activate them.");
        setPopups(results[4].data || []);
        setMerch(results[5].data || []);
      } catch {
        if (active) setNotice("Some District shelves are waiting for the database update. The rest of the experience is still available.");
      } finally { if (active) setLoading(false); }
    }
    load();
    const feedChannel = db?.channel("tmd-district-feed")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "posts" }, () => {
        if (active) void load();
      })
      .subscribe();
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible" && active) void load();
    };
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      active = false;
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      if (db && feedChannel) void db.removeChannel(feedChannel);
    };
  }, []);

  const home = useMemo(() => artists.find(a => a.id === homeArtist), [artists, homeArtist]);
  const songs = submissions.filter(s => s.submission_type === "song" && s.file_url);
  const videos = submissions.filter(s => s.submission_type === "video" && s.file_url);

  function toggleSaved(id: string) {
    setSaved(current => {
      const next = current.includes(id) ? current.filter(x => x !== id) : [...current, id];
      localStorage.setItem("tmd:saved", JSON.stringify(next));
      return next;
    });
  }
  function toggleInterest(id: string, kind: "event" | "popup") {
    const setter = kind === "event" ? setEventInterests : setPopupInterests;
    const key = kind === "event" ? "tmd:event-interests" : "tmd:popup-interests";
    setter(current => {
      const next = current.includes(id) ? current.filter(x => x !== id) : [...current, id];
      localStorage.setItem(key, JSON.stringify(next));
      return next;
    });
  }
  function chooseHomeArtist(id: string) {
    setHomeArtist(id);
    localStorage.setItem("tmd:home-artist", id);
  }
  const artistName = (id: string | null) => artists.find(a => a.id === id)?.stage_name || "TMD Artist";

  return (
    <main className="min-h-screen bg-transparent text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-transparent px-4 py-4 backdrop-blur-xl sm:px-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <Link href="/" className="text-2xl font-black tracking-[0.25em]">TMD</Link>
          <div className="flex items-center gap-2"><span className="hidden rounded-full border border-red-300/30 px-3 py-1 text-[10px] font-semibold tracking-[0.2em] text-red-200 sm:inline">PRIVATE BETA</span><Link href="/apply" className="rounded-full bg-white px-4 py-2 text-xs font-bold text-black">Join TMD</Link></div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 sm:px-8"><TMDAdSlot placement="explore" /></div>

      <section className="mx-auto max-w-7xl px-4 pb-16 pt-9 sm:px-8 sm:pt-14">
        <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-[radial-gradient(ellipse_at_80%_20%,rgba(220, 38, 38,.22),transparent_45%),linear-gradient(120deg,#241010,#090909_65%)] p-7 sm:p-12">
          <div className="absolute -right-10 -top-16 h-64 w-64 rounded-full border border-white/10 sm:h-96 sm:w-96" />
          <div className="relative max-w-2xl">
            <p className="text-[10px] font-bold tracking-[0.45em] text-red-200/80">THE MEMBERS DISTRICT</p>
            <h1 className="mt-5 text-4xl font-black leading-[.98] tracking-tight sm:text-6xl">MORE THAN<br/>MUSIC. THIS IS TMD.</h1>
            <p className="mt-5 max-w-xl text-sm leading-7 text-zinc-300 sm:text-base">Your District. Your artists. Your culture. Discover the music, people and experiences moving the community.</p>
            <div className="mt-7 flex flex-wrap gap-3"><button onClick={() => setTab("artists")} className="rounded-full bg-white px-6 py-3 text-sm font-bold text-black">Discover artists</button><button onClick={() => setTab("events")} className="rounded-full border border-white/25 px-6 py-3 text-sm font-semibold">Find experiences</button></div>
          </div>
          <div className="relative mt-9 grid grid-cols-3 gap-2 border-t border-white/10 pt-5 sm:mt-12 sm:max-w-xl sm:gap-5">
            {[{n:artists.length,l:"ARTISTS"},{n:events.length,l:"EVENTS"},{n:songs.length+videos.length,l:"RELEASES & VIDEOS"}].map(x=><div key={x.l}><p className="text-2xl font-black sm:text-3xl">{loading?"—":x.n}</p><p className="mt-1 text-[9px] tracking-[0.2em] text-zinc-500 sm:text-[10px]">{x.l}</p></div>)}
          </div>
        </div>

        <nav aria-label="District sections" className="sticky top-[65px] z-20 -mx-4 mt-7 flex gap-2 overflow-x-auto border-b border-white/10 bg-transparent px-4 pb-3 sm:top-[73px] sm:mx-0 sm:px-0">
          {tabs.map(item=><button key={item.id} onClick={()=>{ if(item.id==="merch"){ window.location.assign("/closet"); return; } setTab(item.id); }} className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition ${tab===item.id?"bg-white text-black":"bg-white/[0.06] text-zinc-300 hover:bg-white/10"}`}>{item.label}</button>)}
        </nav>
        {notice && <p className="mt-5 rounded-xl border border-red-900/50 bg-red-950/20 p-3 text-xs text-red-100">{notice}</p>}
        {loading && <p className="py-12 text-center text-sm text-zinc-500">Loading your District…</p>}

        {!loading && tab==="home" && <div className="mt-9 space-y-10">
          <section className="rounded-2xl border border-red-300/20 bg-[#0b0b0b] p-5 sm:p-7"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-bold tracking-[.3em] text-red-200">THE DISTRICT IS MOVING</p><h2 className="mt-2 text-2xl font-black sm:text-3xl">What’s happening now.</h2><p className="mt-2 max-w-xl text-sm text-zinc-400">Fresh moments shared by TMD-approved artists. Real posts, real people, right from the District.</p></div><span className="rounded-full border border-white/10 px-3 py-1 text-[10px] text-zinc-400">{feedPosts.length} RECENT POSTS</span></div><div className="mt-5"><CommunityFeed key={feedPosts.map(post=>post.id).join("-")} posts={feedPosts} currentUserId={currentUserId}/></div></section>
          <section><div className="flex items-end justify-between gap-4"><div><p className="text-[10px] tracking-[0.3em] text-zinc-500">YOUR DISTRICT</p><h2 className="mt-2 text-2xl font-bold sm:text-3xl">Welcome in.</h2></div><span className="rounded-full border border-white/15 px-3 py-1 text-[10px] text-zinc-400">MEMBER PREVIEW</span></div>
            {home ? <div className="mt-5 flex flex-col justify-between gap-4 rounded-2xl border border-red-200/20 bg-gradient-to-r from-red-950/30 to-white/[0.03] p-5 sm:flex-row sm:items-center"><div><p className="text-[10px] tracking-[0.3em] text-red-200">YOUR HOME ARTIST</p><h3 className="mt-2 text-2xl font-black">{home.stage_name}</h3><p className="mt-1 text-sm text-zinc-400">{home.bio || "Your artist, front and center."}</p></div><Link href={`/artists/${home.id}`} className="rounded-full bg-white px-5 py-2 text-center text-xs font-bold text-black">Visit artist</Link></div> : <p className="mt-4 text-sm text-zinc-500">Choose a Home Artist from any artist card to personalize your District.</p>}
          </section>
          <Shelf title="Artist Avenue" detail="Meet the artists shaping The Members District. Open a profile, follow their journey, and choose your own Home Artist." count={artists.length}><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{artists.slice(0,3).map(a=><ArtistCard key={a.id} artist={a} saved={saved.includes(a.id)} onSave={()=>toggleSaved(a.id)} onHome={()=>chooseHomeArtist(a.id)} isHome={homeArtist===a.id}/>)}</div><div className="mt-4"><button onClick={()=>setTab("artists")} className="rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-white">Explore the full roster ↗</button></div></Shelf>
          <Shelf title="Your saved artists" detail="Artists you’ve saved on this device. Choose a Home Artist to personalize your District." count={saved.filter(id=>artists.some(a=>a.id===id)).length}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{artists.filter(a=>saved.includes(a.id)).slice(0,3).map(a=><ArtistCard key={a.id} artist={a} saved={saved.includes(a.id)} onSave={()=>toggleSaved(a.id)} onHome={()=>chooseHomeArtist(a.id)} isHome={homeArtist===a.id}/>)}</div>
          </Shelf>
          <section className="overflow-hidden rounded-2xl border border-red-300/20 bg-[radial-gradient(ellipse_at_85%_10%,rgba(220,38,38,.16),transparent_45%),#0b0b0b] p-5 sm:p-7"><p className="text-[10px] font-black tracking-[.3em] text-red-200">THE SOUND BEHIND TMD</p><div className="mt-3 flex flex-wrap items-center gap-2"><h2 className="text-2xl font-black">VonnySinatra</h2><VerifiedBadge className="h-5 w-5" label="Official TMD Executive Producer"/></div><p className="mt-2 text-sm text-zinc-400">The Mastermind Behind the TMD Sound.</p><Link href="/producers/vonnysinatra" className="mt-4 inline-flex rounded-full border border-white/20 px-4 py-2 text-xs font-bold text-white">Meet the Executive Producer ↗</Link></section>
          <Shelf title="Fresh from the District" detail="Approved releases and videos from the TMD roster." count={songs.length+videos.length}><div className="grid gap-3 sm:grid-cols-2">{submissions.slice(0,4).map(s=><ContentCard key={s.id} item={s} artist={artistName(s.artist_id)}/>)}</div></Shelf>
          <Shelf title="Coming together" detail="Shows, pop-ups and real-world District moments." count={events.length+popups.length}><div className="grid gap-3 sm:grid-cols-2">{events.slice(0,2).map(e=><EventCard key={e.id} event={e} interested={eventInterests.includes(e.id)} onInterest={()=>toggleInterest(e.id,"event")}/>) }{popups.slice(0,2).map(p=><PopupCard key={p.id} popup={p} interested={popupInterests.includes(p.id)} onInterest={()=>toggleInterest(p.id,"popup")}/>)}</div></Shelf>
          <Shelf title="The District bulletin" detail="Official word from TMD." count={announcements.length}><div className="grid gap-3 sm:grid-cols-2">{announcements.slice(0,2).map(a=><article key={a.id} className="rounded-2xl border border-white/10 p-5"><p className="text-[9px] tracking-[.25em] text-red-200">TMD UPDATE</p><h3 className="mt-2 font-bold">{a.title}</h3><p className="mt-2 text-sm leading-6 text-zinc-400">{a.body}</p></article>)}</div></Shelf>
        </div>}

        {!loading && tab==="artists" && <section className="mt-8"><SectionTitle title="The roster" detail="TMD-approved artists. Find your people and set your Home Artist."/><div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{artists.map(a=><ArtistCard key={a.id} artist={a} saved={saved.includes(a.id)} onSave={()=>toggleSaved(a.id)} onHome={()=>chooseHomeArtist(a.id)} isHome={homeArtist===a.id}/>)}</div>{artists.length===0&&<Empty title="The roster is being built." detail="Approved TMD artist profiles will appear here as the roster is published."/>}</section>}
        {!loading && tab==="sound" && <section className="mt-8">
          <SectionTitle title="The Sound Behind TMD" detail="Meet the creative force shaping the musical identity of The Members District."/>
          <article className="mt-5 overflow-hidden rounded-[28px] border border-red-300/20 bg-[radial-gradient(ellipse_at_85%_10%,rgba(220,38,38,.18),transparent_45%),linear-gradient(135deg,#171010,#080808_68%)]">
            <div className="p-6 sm:p-9">
              <p className="text-[10px] font-black tracking-[.32em] text-red-200">TMD EXECUTIVE PRODUCER</p>
              <div className="mt-4 flex flex-wrap items-center gap-3"><h2 className="text-3xl font-black tracking-tight sm:text-5xl">VonnySinatra</h2><VerifiedBadge className="h-6 w-6" label="Official TMD Executive Producer"/></div>
              <p className="mt-3 max-w-2xl text-base font-semibold text-zinc-200">The Mastermind Behind the TMD Sound.</p>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">Discover the producer, explore the creative vision, and hear the sound helping shape The Members District.</p>
              <Link href="/producers/vonnysinatra" className="mt-6 inline-flex rounded-full bg-white px-5 py-3 text-xs font-black text-black">Meet VonnySinatra ↗</Link>
            </div>
          </article>
        </section>}
        {!loading && tab==="music" && <section className="mt-8"><SectionTitle title="Music from the District" detail="Approved songs and releases from TMD artists."/><div className="mt-5 grid gap-3 sm:grid-cols-2">{songs.map(s=><ContentCard key={s.id} item={s} artist={artistName(s.artist_id)}/>)}</div>{songs.length===0&&<Empty title="The first drop is loading." detail="Approved music submissions will appear here."/>}</section>}
        {!loading && tab==="videos" && <section className="mt-8"><SectionTitle title="Watch the District" detail="Videos, episodes and visuals from the roster."/><div className="mt-5 grid gap-3 sm:grid-cols-2">{videos.map(s=><ContentCard key={s.id} item={s} artist={artistName(s.artist_id)}/>)}</div>{videos.length===0&&<Empty title="The screen is yours soon." detail="Approved video submissions will appear here."/>}</section>}
        {!loading && tab==="events" && <section className="mt-8"><SectionTitle title="District events" detail="Shows, listening parties and community link-ups."/><div className="mt-5 grid gap-3 sm:grid-cols-2">{events.map(e=><EventCard key={e.id} event={e} interested={eventInterests.includes(e.id)} onInterest={()=>toggleInterest(e.id,"event")}/>)}</div>{events.length===0&&<Empty title="The next link-up is on the way." detail="Published TMD events will appear here."/>}</section>}
        {!loading && tab==="popups" && <section className="mt-8"><SectionTitle title="Out in the world" detail="Limited drops, neighborhood pop-ups and District meetups."/><div className="mt-5 grid gap-3 sm:grid-cols-2">{popups.map(p=><PopupCard key={p.id} popup={p} interested={popupInterests.includes(p.id)} onInterest={()=>toggleInterest(p.id,"popup")}/>)}</div>{popups.length===0&&<Empty title="Something is coming." detail="TMD pop-ups will appear here once published by the team."/>}</section>}
        {!loading && tab==="merch" && <section className="mt-8"><SectionTitle title="District gear" detail="Drops, merch and pieces from the TMD world."/><div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{merch.map(m=><article key={m.id} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">{m.image_url?<img src={m.image_url} alt={m.title} className="h-56 w-full object-cover"/>:<div className="flex h-56 items-center justify-center bg-gradient-to-br from-zinc-800 to-black text-4xl font-black tracking-widest text-zinc-600">TMD</div>}<div className="p-5">{m.drop_name&&<p className="text-[9px] font-black tracking-[.2em] text-red-200">{m.drop_name}</p>}<div className="mt-1 flex items-center gap-2"><h3 className="text-lg font-bold">{m.title}</h3>{m.is_featured&&<span className="rounded-full border border-red-300/30 px-2 py-1 text-[8px] font-black tracking-wider text-red-200">FEATURED</span>}</div><p className="mt-2 text-sm text-zinc-400">{m.description}</p><p className="mt-2 text-[10px] text-zinc-500">{(m.size_options||[]).length?"Sizes: "+m.size_options.join(", "):""}{(m.color_options||[]).length?" · Colors: "+m.color_options.join(", "):""}</p><div className="mt-4 flex items-center justify-between gap-2"><div><span className="font-semibold">{m.price==null?"Coming soon":`${Number(m.price).toFixed(2)}`}</span><p className={"mt-1 text-[10px] "+(m.stock_quantity===0?"text-red-300":m.stock_quantity<=5?"text-amber-200":"text-zinc-500")}>{m.stock_quantity===0?"Out of stock":m.stock_quantity<=5?"Limited stock":"In stock"}</p></div>{m.product_url&&m.stock_quantity>0&&<a href={m.product_url} target="_blank" rel="noreferrer" className="rounded-full bg-white px-4 py-2 text-xs font-bold text-black">Shop drop</a>}</div></div></article>)}</div>{merch.length===0&&<Empty title="The gear shelf is being curated." detail="TMD releases and merchandise will be listed here."/>}</section>}
        {!loading && tab==="updates" && <section className="mt-8"><SectionTitle title="From TMD" detail="Announcements and official District news."/><div className="mt-5 grid gap-3 sm:grid-cols-2">{announcements.map(a=><article key={a.id} className="rounded-2xl border border-white/10 p-5"><p className="text-[9px] tracking-[.25em] text-red-200">OFFICIAL UPDATE</p><h3 className="mt-2 text-lg font-bold">{a.title}</h3><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-zinc-400">{a.body}</p></article>)}</div>{announcements.length===0&&<Empty title="No new announcements." detail="Official TMD updates will appear here."/>}</section>}
        <div className="mt-14 rounded-3xl border border-white/10 bg-gradient-to-r from-zinc-900 to-black p-7 sm:p-9"><p className="text-[10px] tracking-[.3em] text-red-200">MORE THAN MUSIC</p><h2 className="mt-3 text-3xl font-black">You belong in the District.</h2><p className="mt-3 max-w-xl text-sm leading-6 text-zinc-400">Join the community, discover the roster and stay close to every release and real-world experience.</p><Link href="/apply" className="mt-6 inline-flex rounded-full bg-white px-6 py-3 text-sm font-bold text-black">Get involved with TMD</Link></div>
      </section>
      <footer className="border-t border-white/10 px-5 py-8 text-center text-[10px] tracking-[.3em] text-zinc-600">TMD — THE MEMBERS DISTRICT</footer>
    </main>
  );
}


function CommunityFeed({posts:initialPosts,currentUserId}:{posts:FeedPost[];currentUserId:string|null}){
  const [posts,setPosts]=useState(initialPosts);
  const [busyId,setBusyId]=useState("");
  async function toggleLike(post:FeedPost){
    const db=createClient();
    if(!db)return;
    if(!currentUserId){window.location.href="/join?mode=login&next="+encodeURIComponent("/explore");return;}
    if(busyId===post.id)return;
    setBusyId(post.id);
    const next=!post.liked;
    setPosts(current=>current.map(item=>item.id===post.id?{...item,liked:next,likes_count:Math.max(0,item.likes_count+(next?1:-1))}:item));
    const result=next?await db.from("post_likes").insert({post_id:post.id,user_id:currentUserId}):await db.from("post_likes").delete().eq("post_id",post.id).eq("user_id",currentUserId);
    if(result.error)setPosts(current=>current.map(item=>item.id===post.id?{...item,liked:!next,likes_count:Math.max(0,item.likes_count+(next?-1:1))}:item));
    setBusyId("");
  }
  if(!posts.length)return <div className="rounded-xl border border-dashed border-white/10 px-5 py-8 text-center"><p className="font-semibold text-white">The District feed is warming up.</p><p className="mt-2 text-sm text-zinc-500">As approved artists share posts, their latest moments will appear here.</p></div>;
  return <div className="grid gap-3 md:grid-cols-2">{posts.slice(0,6).map(post=><article key={post.id} className="overflow-hidden rounded-xl border border-white/10 bg-black/40">
    <div className="flex items-center gap-3 p-4"><div className="h-10 w-10 overflow-hidden rounded-full border border-white/10 bg-zinc-900">{post.avatar_url?<img src={post.avatar_url} alt="" className="h-full w-full object-cover"/>:<span className="flex h-full items-center justify-center font-bold">{post.artist_name.slice(0,1)}</span>}</div><div className="min-w-0 flex-1"><Link href={`/artists/${post.artist_id}`} className="truncate text-sm font-bold text-white hover:text-red-200">{post.artist_name}</Link><p className="text-[10px] text-zinc-500">{new Date(post.created_at).toLocaleDateString(undefined,{month:"short",day:"numeric"})}{post.location_name?" · "+post.location_name:""}</p></div><span className="rounded-full border border-red-300/20 px-2 py-1 text-[9px] tracking-wider text-red-200">DISTRICT POST</span></div>
    {post.media_url&&(post.media_type==="video"?<video src={post.media_url} controls playsInline preload="metadata" className="max-h-[360px] w-full bg-black object-contain"/>:<img src={post.media_url} alt={post.body||"Artist post"} loading="lazy" className="max-h-[360px] w-full bg-black object-cover"/>)} 
    {post.body&&<p className="whitespace-pre-wrap px-4 pt-3 text-sm leading-6 text-zinc-200">{post.body}</p>}
    <div className="flex items-center gap-4 border-t border-white/10 px-4 py-3"><button type="button" disabled={busyId===post.id} onClick={()=>toggleLike(post)} className={post.liked?"text-sm font-semibold text-red-300":"text-sm font-semibold text-zinc-300 hover:text-white"}>{post.liked?"♥":"♡"} {post.likes_count} <span className="ml-1 text-xs font-normal">Like</span></button><Link href={`/artists/${post.artist_id}`} className="text-sm text-zinc-400 hover:text-white">◯ {post.comments_count} <span className="ml-1 text-xs">Comments</span></Link><Link href={`/artists/${post.artist_id}`} className="ml-auto text-xs font-semibold text-red-200">View artist ↗</Link></div>
  </article>)}</div>;
}

function SectionTitle({title,detail}:{title:string;detail:string}){return <><h2 className="text-2xl font-bold sm:text-3xl">{title}</h2><p className="mt-2 text-sm text-zinc-500">{detail}</p></>}
function Shelf({title,detail,count,children}:{title:string;detail:string;count:number;children:React.ReactNode}){return <section><div className="mb-4 flex items-end justify-between gap-3"><div><h2 className="text-xl font-bold">{title}</h2><p className="mt-1 text-xs text-zinc-500">{detail}</p></div><span className="text-xs text-zinc-600">{count}</span></div>{children}</section>}
function ArtistCard({artist,saved,onSave,onHome,isHome}:{artist:Artist;saved:boolean;onSave:()=>void;onHome:()=>void;isHome:boolean}){return <article className="overflow-hidden rounded-2xl border border-white/10 bg-[#0b0b0b]"><div className="relative h-36 overflow-hidden bg-[radial-gradient(ellipse_at_70%_20%,rgba(220,38,38,.22),transparent_55%),linear-gradient(135deg,#171010,#080808)]">{artist.cover_url&&<img src={artist.cover_url} alt="" className="absolute inset-0 h-full w-full object-cover"/>}<div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/10"/><span className="absolute left-3 top-3 rounded-full border border-white/20 bg-black/55 px-3 py-1 text-[9px] tracking-[.25em] text-white">TMD APPROVED</span></div><div className="relative px-5 pb-5"><div className="-mt-10 flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-4 border-[#0b0b0b] bg-[#1a1a1a] text-xl font-black text-white shadow-lg">{artist.avatar_url||artist.photo_url?<img src={artist.avatar_url||artist.photo_url||undefined} alt={`${artist.stage_name} profile`} className="h-full w-full object-cover"/>:<span>{artist.stage_name.slice(0,1).toUpperCase()}</span>}</div><div className="mt-3 flex flex-wrap items-center gap-2"><h3 className="text-xl font-bold text-white">{artist.stage_name}</h3><VerifiedBadge className="h-5 w-5" label="TMD verified artist"/></div><p className="mt-2 min-h-10 text-sm leading-5 text-zinc-400">{artist.bio||"Artist on The Members District."}</p><div className="mt-4 flex flex-wrap gap-2"><Link href={artist.id === "wayne35-featured" ? "/wayne35" : `/artists/${artist.id}`} className="rounded-full bg-white px-4 py-2 text-xs font-bold text-black">View profile</Link><button onClick={onSave} className="rounded-full border border-white/20 px-4 py-2 text-xs text-white">{saved?"Saved ✓":"Save artist"}</button><button onClick={onHome} className="rounded-full border border-red-200/30 px-4 py-2 text-xs text-red-100">{isHome?"Home Artist ✓":"Make Home Artist"}</button></div></div></article>}
function ContentCard({item,artist}:{item:Submission;artist:string}){
  const mediaUrl = `/api/releases/${encodeURIComponent(item.id)}`;
  return <article className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
    <div className="flex items-center gap-4">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-zinc-700 to-black text-lg">{item.submission_type==="song"?"♫":"▶"}</div>
      <div className="min-w-0 flex-1"><p className="text-[9px] tracking-[.2em] text-zinc-500">{item.submission_type==="song"?"TMD MUSIC":"TMD VIDEO"}</p><h3 className="truncate font-semibold">{item.title}</h3><p className="mt-1 text-xs text-zinc-500">{artist}</p></div>
      <span className="rounded-full border border-white/15 px-3 py-1 text-[9px] uppercase tracking-wider text-zinc-400">Approved</span>
    </div>
    <div className="mt-4">
      {item.submission_type==="song"
        ? <audio controls preload="none" className="w-full" src={mediaUrl}>Your browser does not support audio playback.</audio>
        : <video controls preload="none" playsInline className="max-h-[420px] w-full rounded-xl bg-black" src={mediaUrl}>Your browser does not support video playback.</video>}
    </div>
  </article>;
}
function EventCard({event,interested,onInterest}:{event:EventItem;interested:boolean;onInterest:()=>void}){return <article className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]"><Link href={"/events/"+event.id} className="block"><div className="aspect-[16/9] overflow-hidden bg-[radial-gradient(ellipse_at_70%_15%,rgba(220,38,38,.22),transparent_60%),#151010]">{event.image_url?<img src={event.image_url} alt={event.title} className="h-full w-full object-cover transition duration-500 hover:scale-[1.02]"/>:<div className="grid h-full place-items-center text-4xl text-red-200">✦</div>}</div><div className="p-5"><p className="text-[9px] tracking-[.25em] text-red-200">DISTRICT EVENT</p><h3 className="mt-2 text-xl font-bold">{event.title}</h3><p className="mt-2 line-clamp-2 text-sm text-zinc-400">{event.description}</p><p className="mt-4 text-xs text-zinc-300">{event.event_date?new Date(event.event_date).toLocaleString():"Date to be announced"}{event.location?" · "+event.location:""}</p></div></Link><div className="border-t border-white/10 px-5 py-3"><div className="flex items-center justify-between gap-3"><Link href={"/events/"+event.id} className="text-xs font-bold text-red-200">Event details ↗</Link><button onClick={onInterest} className="rounded-full border border-white/20 px-4 py-2 text-xs">{interested?"Interested ✓":"I’m interested"}</button></div></div></article>}
function PopupCard({popup,interested,onInterest}:{popup:Popup;interested:boolean;onInterest:()=>void}){return <article className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">{popup.image_url?<img src={popup.image_url} alt={popup.title} className="h-44 w-full object-cover"/>:<div className="h-44 bg-[radial-gradient(ellipse_at_70%_20%,rgba(220, 38, 38,.22),transparent_55%),linear-gradient(135deg,#171010,#080808)]"/>}<div className="p-5"><p className="text-[9px] tracking-[.25em] text-red-200">POP-UP EXPERIENCE</p><h3 className="mt-2 text-xl font-bold">{popup.title}</h3><p className="mt-2 text-sm text-zinc-400">{popup.description}</p><p className="mt-4 text-xs text-zinc-300">{popup.event_date?new Date(popup.event_date).toLocaleString():"Date to be announced"}{popup.location?" · "+popup.location:""}</p><button onClick={onInterest} className="mt-4 rounded-full border border-white/20 px-4 py-2 text-xs">{interested?"Saved ✓":"Keep me posted"}</button></div></article>}
function Empty({title,detail}:{title:string;detail:string}){return <div className="rounded-2xl border border-dashed border-white/15 px-6 py-12 text-center"><h3 className="text-lg font-semibold">{title}</h3><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-zinc-500">{detail}</p></div>}
