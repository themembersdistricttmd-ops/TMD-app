"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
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
  const artistName = (id: string | null) => artists.find((artist) => artist.id === id)?.stage_name || "TMD Artist";
  const featuredHref = featured?.stage_name.toLowerCase() === "wayne35" ? "/wayne35" : featured ? "/artists/" + featured.id : "/explore";

  return (
    <main className="tmd-app-shell min-h-screen w-full overflow-x-clip bg-black px-4 pb-32 pt-5 text-white sm:px-6">
      <div className="mx-auto max-w-6xl">
        <header className="mb-5 flex items-center justify-between gap-3">
          <div><p className="text-[9px] font-black tracking-[.34em] text-red-300">THE MEMBERS DISTRICT</p><h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">THE DISTRICT<span className="text-red-400">.</span></h1></div>
          <Link href="/profile" className="rounded-full border border-white/15 bg-white/[.04] px-4 py-2.5 text-xs font-bold text-zinc-200 transition hover:border-red-400/40">Your profile ↗</Link>
        </header>

        <DistrictThoughtCards />

        <nav aria-label="District sections" className="sticky top-0 z-30 -mx-4 mt-4 border-y border-white/10 bg-black/95 px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6">
          <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto">
            {tabs.map((tab) => <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} aria-pressed={activeTab === tab.id} className={"flex shrink-0 items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-black transition " + (activeTab === tab.id ? "border-red-500/50 bg-red-600 text-white shadow-[0_6px_24px_rgba(220,38,38,.18)]" : "border-white/10 bg-[#101010] text-zinc-400 hover:border-white/25 hover:text-white")}><span>{tab.mark}</span>{tab.label}</button>)}
          </div>
        </nav>

        {activeTab === "pulse" && <div className="mt-8 space-y-9">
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



function DistrictThoughtCards() {
  type DeckCard = { artistId:string; userId:string; name:string; avatar:string|null; thought:string|null; thoughtId:string|null; createdAt:string|null };
  const [userId,setUserId]=useState<string|null>(null);
  const [deck,setDeck]=useState<DeckCard[]>([]);
  const [active,setActive]=useState(0);
  const [draft,setDraft]=useState("");
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [notice,setNotice]=useState("");
  const db=createClient();

  useEffect(()=>{
    let alive=true;
    async function load(){
      if(!db){if(alive)setLoading(false);return;}
      try{
        const [{data:{session}},{data:artists,error:artistError},{data:thoughts,error:thoughtError}]=await Promise.all([
          db.auth.getSession(),
          db.from("artist_profiles").select("id,user_id,stage_name,photo_url").eq("status","active").order("created_at",{ascending:true}).limit(50),
          db.from("artist_thoughts").select("id,author_id,body,created_at").order("created_at",{ascending:false}).limit(100)
        ]);
        if(artistError)throw artistError;
        if(thoughtError)throw thoughtError;
        const currentUser=session?.user?.id||null;
        const ids=(artists||[]).map((a:any)=>a.user_id).filter(Boolean);
        const {data:profiles}=ids.length?await db.from("member_profiles").select("user_id,avatar_url").in("user_id",ids):{data:[] as any[]};
        const avatarMap=new Map((profiles||[]).map((p:any)=>[p.user_id,p.avatar_url]));
        const thoughtMap=new Map<string,any>();
        for(const thought of thoughts||[]) if(!thoughtMap.has(thought.author_id)) thoughtMap.set(thought.author_id,thought);
        const next=(artists||[]).map((artist:any)=>{
          const thought=thoughtMap.get(artist.user_id);
          return {artistId:artist.id,userId:artist.user_id,name:artist.stage_name||"TMD ARTIST",avatar:avatarMap.get(artist.user_id)||artist.photo_url||null,thought:thought?.body||null,thoughtId:thought?.id||null,createdAt:thought?.created_at||null};
        });
        if(alive){setUserId(currentUser);setDeck(next);const ownIndex=next.findIndex((card:DeckCard)=>card.userId===currentUser);setActive(Math.max(0,ownIndex));}
      }catch{if(alive)setNotice("The Artist Thoughts deck couldn't load. Please try again.");}
      finally{if(alive)setLoading(false);}
    }
    void load();
    return()=>{alive=false;};
  },[]);

  const card=deck[active]||null;
  const isOwn=Boolean(card&&userId&&card.userId===userId);
  async function publish(){
    const body=draft.trim();
    if(!body||!db||!card||!isOwn||saving)return;
    setSaving(true);setNotice("");
    try{
      const {data,error}=await db.from("artist_thoughts").insert({author_id:userId,body}).select("id,author_id,body,created_at").single();
      if(error)throw error;
      setDeck(current=>current.map((item,index)=>index===active?{...item,thought:data.body,thoughtId:data.id,createdAt:data.created_at}:item));
      setDraft("");
    }catch{setNotice("Your thought couldn't be added. Please try again.");}
    finally{setSaving(false);}
  }
  function shuffle(){
    setDeck(current=>{
      const next=[...current];
      for(let i=next.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[next[i],next[j]]=[next[j],next[i]];}
      const ownIndex=next.findIndex(item=>item.userId===userId);
      setActive(Math.max(0,ownIndex));
      return next;
    });
  }
  function move(direction:number){if(deck.length)setActive(index=>(index+direction+deck.length)%deck.length);}

  return <section className="mt-5" aria-label="Daily Thoughts">
    <div className="mb-3 flex items-end justify-between gap-3">
      <div><p className="text-[9px] font-black tracking-[.3em] text-red-300">THE MEMBERS DISTRICT · ARTIST DECK</p><h2 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Daily Thoughts<span className="text-red-400">.</span></h2></div>
      <span className="rounded-full border border-red-500/30 bg-red-500/[.08] px-3 py-1.5 text-[9px] font-black tracking-[.15em] text-red-200">YU-GI-OH! STYLE DECK</span>
    </div>
    <div className="rounded-[24px] border border-white/10 bg-[#0b0b0b] p-3 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-3 px-1"><p className="text-[9px] font-black tracking-[.22em] text-zinc-500">ARTIST THOUGHT CARDS</p><p className="text-[10px] font-bold tabular-nums text-zinc-500">{deck.length ? (active+1)+" / "+deck.length : "0 CARDS"}</p></div>
      {loading?<div className="flex min-h-[430px] items-center justify-center text-xs text-zinc-500">Shuffling the deck…</div>:card?<div className="mx-auto w-full max-w-[390px]">
        <div className="relative overflow-hidden rounded-[22px] border-[4px] border-[#a17b43] bg-[#d7c18d] p-2 text-[#261b0e] shadow-[0_20px_60px_rgba(0,0,0,.55)]">
          <div className="flex items-center justify-between border-b border-[#72552f]/60 px-2 pb-2 pt-1"><span className="truncate text-sm font-black">{card.name}</span><span className="shrink-0 text-[11px] tracking-[.1em]">✦ ✦ ✦ ✦ ✦</span></div>
          <div className="relative mt-2 aspect-square overflow-hidden border-[3px] border-[#72552f] bg-[#160e0c]">
            {card.avatar?<img src={card.avatar} alt={card.name+" profile"} className="h-full w-full object-cover"/>:<div className="flex h-full items-center justify-center text-7xl text-[#c4a66c]">{card.name.slice(0,1).toUpperCase()}</div>}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 to-transparent"/>
          </div>
          <div className="mt-2 flex items-center justify-between border-b border-[#72552f]/50 px-1 pb-1"><span className="text-[9px] font-black tracking-[.12em]">DAILY THOUGHTS</span><span className="text-[8px] font-black">[ARTIST / STATUS]</span></div>
          <div className="mt-2 min-h-[132px] border border-[#80623a] bg-[#f0e4c2] p-3">
            {isOwn?<><label htmlFor="district-daily-thought" className="block text-[9px] font-black tracking-[.13em] text-[#604726]">YOUR THOUGHTS TODAY</label><textarea id="district-daily-thought" value={draft} onChange={e=>setDraft(e.target.value.slice(0,500))} maxLength={500} rows={3} placeholder="What’s on your mind today?" className="mt-2 w-full resize-none bg-transparent text-sm leading-5 text-[#241b10] outline-none placeholder:text-[#8a785a]"/>{card.thought&&<p className="mt-2 border-t border-[#9c8052]/40 pt-2 text-[11px] leading-5 text-[#5a4528]">Last thought: {card.thought}</p>}</>:card.thought?<><p className="text-[8px] font-black tracking-[.14em] text-[#72552f]">THOUGHT OF THE DAY</p><p className="mt-2 whitespace-pre-wrap text-sm leading-5 text-[#241b10]">{card.thought}</p></>:<div className="flex min-h-[104px] flex-col justify-center"><p className="text-[9px] font-black tracking-[.14em] text-[#72552f]">NO THOUGHT ADDED YET</p><p className="mt-2 text-xs leading-5 text-[#806b4a]">This artist’s card is waiting for their daily thought.</p></div>}
          </div>
          <div className="flex items-center justify-between px-1 pb-1 pt-2 text-[8px] font-black tracking-[.12em] text-[#5c4729]"><span>THE MEMBERS DISTRICT</span><span>ATK 0000 · DEF 0000</span></div>
        </div>
        {isOwn&&<button type="button" onClick={publish} disabled={!draft.trim()||saving} className="mt-3 w-full rounded-xl bg-red-600 px-5 py-3.5 text-xs font-black tracking-wide text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-40">{saving?"ADDING THOUGHT…":"＋ ADD TO THE DECK"}</button>}
        <div className="mt-4 flex items-center justify-between gap-2"><button type="button" onClick={()=>move(-1)} disabled={deck.length<2} className="rounded-full border border-white/15 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-30">← Previous</button><button type="button" onClick={shuffle} disabled={deck.length<2} className="rounded-full border border-red-400/40 bg-red-500/10 px-4 py-2.5 text-xs font-black text-red-200 disabled:opacity-30">⤨ SHUFFLE DECK</button><button type="button" onClick={()=>move(1)} disabled={deck.length<2} className="rounded-full border border-white/15 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-30">Next →</button></div>
      </div>:<div className="mx-auto max-w-sm py-12 text-center"><div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl border border-[#a17b43] bg-[#d7c18d] text-4xl text-[#72552f]">✦</div><h3 className="mt-4 text-lg font-black">The deck is waiting for its artists.</h3><p className="mt-2 text-xs leading-5 text-zinc-500">Approved artist profiles will appear as cards. Each card stays empty until its artist adds a thought.</p></div>}
      {notice&&<p role="status" className="mt-3 text-xs text-red-200">{notice}</p>}
    </div>
  </section>;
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
