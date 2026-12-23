"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import TMDPostActions from "@/components/TMDPostActions";

type Artist = { id:string; user_id:string|null; stage_name:string; bio:string|null; photo_url:string|null; cover_url:string|null; avatar_url:string|null };
type Release = { id:string; artist_id:string|null; title:string; submission_type:"song"|"video"; created_at:string };
type EventItem = { id:string; title:string; description:string|null; location:string|null; event_date:string|null };
type Announcement = {id:string;title:string;body:string;created_at:string};
type Merch = { id:string; title:string; description:string|null; price:number|null; image_url:string|null; product_url:string|null; stock_quantity:number; drop_name:string|null };
type FeedPost = {id:string;author_id:string;body:string|null;media_url:string|null;media_type:string|null;category:string;created_at:string;author_name:string;avatar_url:string|null;likes:number;comments:number;liked:boolean};
type Category = "all"|"artists"|"music"|"videos"|"events"|"merch";
const categories:{id:Category;label:string}[]=[
 {id:"all",label:"For you"},{id:"artists",label:"Artists"},{id:"music",label:"Music"},
 {id:"videos",label:"Videos"},{id:"events",label:"Events"},{id:"merch",label:"Merch"}
];

export default function TMDDiscoveryExperience(){
 const [category,setCategory]=useState<Category>("all");
 const [query,setQuery]=useState("");
 const [artists,setArtists]=useState<Artist[]>([]);
 const [posts,setPosts]=useState<FeedPost[]>([]);
 const [releases,setReleases]=useState<Release[]>([]);
 const [events,setEvents]=useState<EventItem[]>([]);
 const [announcements,setAnnouncements]=useState<Announcement[]>([]);
 const [merch,setMerch]=useState<Merch[]>([]);
 const [saved,setSaved]=useState<string[]>([]);
 const [loading,setLoading]=useState(true);
 const [notice,setNotice]=useState("");
 const [userId,setUserId]=useState<string|null>(null);
 const db=useMemo(()=>createClient(),[]);
 useEffect(()=>{
  try{setSaved(JSON.parse(localStorage.getItem("tmd:explore-saved")||"[]"));}catch{setSaved([]);}
  let active=true;
  async function load(){
   if(!db){setLoading(false);setNotice("Explore is waiting for District content.");return;}
   try{
    const {data:{user}}=await db.auth.getUser();
    if(user)setUserId(user.id);
    const [a,r,e,m,p,n]=await Promise.all([
     db.from("artist_profiles").select("id,user_id,stage_name,bio,photo_url,cover_url").eq("status","active").order("created_at",{ascending:false}),
     db.from("submissions").select("id,artist_id,title,submission_type,created_at").eq("status","approved").in("submission_type",["song","video"]).order("created_at",{ascending:false}),
     db.from("events").select("id,title,description,location,event_date").eq("status","published").order("event_date",{ascending:true}),
     db.from("merch_items").select("id,title,description,price,image_url,product_url,stock_quantity,drop_name").eq("status","published").order("created_at",{ascending:false}),
     db.from("posts").select("id,author_id,body,media_url,media_type,category,created_at").eq("status","published").order("created_at",{ascending:false}).limit(20)
,
     db.from("announcements").select("id,title,body,created_at").eq("published",true).order("created_at",{ascending:false}).limit(8)
    ]);
    if(!active)return;
    if(a.error)throw a.error;
    const rows=(a.data||[]) as Artist[];
    const ids=rows.map(x=>x.user_id).filter((x):x is string=>Boolean(x));
    let profiles:{user_id:string;avatar_url:string|null;cover_url:string|null}[]=[];
    if(ids.length){const p=await db.from("member_profiles").select("user_id,avatar_url,cover_url").in("user_id",ids);profiles=p.data||[];}
    const map=new Map(profiles.map(x=>[x.user_id,x]));
    setArtists(rows.map(x=>({...x,avatar_url:map.get(x.user_id||"")?.avatar_url||x.photo_url,cover_url:map.get(x.user_id||"")?.cover_url||x.cover_url})));
    setReleases((r.data||[]) as Release[]);setEvents(e.data||[]);setAnnouncements((n.data||[]) as Announcement[]);setMerch(m.data||[]);
    const postRows=p.data||[];
    if(postRows.length){
     const authorIds=[...new Set(postRows.map((x:any)=>x.author_id))];
     const [profiles,likes,comments]=await Promise.all([
      db.from("member_profiles").select("user_id,display_name,username,avatar_url").in("user_id",authorIds),
      db.from("post_likes").select("post_id").in("post_id",postRows.map((x:any)=>x.id)),
      db.from("post_comments").select("post_id").in("post_id",postRows.map((x:any)=>x.id))
     ]);
     const likesMine=user?await db.from("post_likes").select("post_id").eq("user_id",user.id).in("post_id",postRows.map((x:any)=>x.id)):{data:[] as {post_id:string}[]};
     const profileMap=new Map((profiles.data||[]).map((x:any)=>[x.user_id,x]));
     const count=(rows: {post_id:string}[] | null | undefined, id:string): number => (rows||[]).filter((x: {post_id:string})=>x.post_id===id).length;
     setPosts(postRows.map((x:any)=>{const profile:any=profileMap.get(x.author_id);return {...x,author_name:profile?.display_name||profile?.username||"District Artist",avatar_url:profile?.avatar_url||null,likes:count(likes.data,x.id),comments:count(comments.data,x.id),liked:(likesMine.data||[]).some((l:{post_id:string})=>l.post_id===x.id)}}));
    }
    if(r.error||e.error||m.error||p.error||n.error)setNotice("Some District content is still being added.");
   }catch{if(active)setNotice("Explore couldn't load everything. Try again in a moment.");}
   finally{if(active)setLoading(false);}
  }
  void load();return()=>{active=false;};
 },[]);
 async function toggleLike(post:FeedPost){if(!db)return;if(!userId){window.location.href="/join?mode=login&next="+encodeURIComponent("/explore");return;}const next=!post.liked;setPosts(current=>current.map(x=>x.id===post.id?{...x,liked:next,likes:Math.max(0,x.likes+(next?1:-1))}:x));const result=next?await db.from("post_likes").insert({post_id:post.id,user_id:userId}):await db.from("post_likes").delete().eq("post_id",post.id).eq("user_id",userId);if(result.error){setPosts(current=>current.map(x=>x.id===post.id?{...x,liked:!next,likes:Math.max(0,x.likes+(next?-1:1))}:x));setNotice("Couldn't update that reaction. Try again.");}}
 const artistName=(id:string|null)=>artists.find(x=>x.id===id)?.stage_name||"TMD Artist";
 const needle=query.trim().toLowerCase();

 const visibleReleases=useMemo(()=>releases.filter(x=>(category==="all"||(category==="music"&&x.submission_type==="song")||(category==="videos"&&x.submission_type==="video"))&&(!needle||(x.title+" "+artistName(x.artist_id)).toLowerCase().includes(needle))),[releases,category,needle,artists]);
 const visibleAnnouncements=announcements.filter(x=>!needle||(x.title+" "+x.body).toLowerCase().includes(needle));
 const visibleEvents=useMemo(()=>events.filter(x=>!needle||(x.title+" "+(x.description||"")+" "+(x.location||"")).toLowerCase().includes(needle)),[events,needle]);
 const visibleMerch=useMemo(()=>merch.filter(x=>!needle||(x.title+" "+(x.description||"")+" "+(x.drop_name||"")).toLowerCase().includes(needle)),[merch,needle]);
 function toggleSave(id:string){setSaved(current=>{const next=current.includes(id)?current.filter(x=>x!==id):[...current,id];localStorage.setItem("tmd:explore-saved",JSON.stringify(next));return next;});}
 const visiblePosts=posts.filter(x=>!needle||((x.body||"")+" "+x.author_name+" "+x.category).toLowerCase().includes(needle));
 const showMusic=category==="all"||category==="music"||category==="videos";
 const showEvents=category==="all"||category==="events";
 const showGear=category==="all"||category==="merch";
 const hasVisibleContent=((category==="all"||category==="artists")&&(visiblePosts.length>0||artists.length>0))||(showMusic&&visibleReleases.length>0)||(showEvents&&(visibleEvents.length>0||visibleAnnouncements.length>0))||(showGear&&visibleMerch.length>0);
 const artistHref=(a:Artist)=>a.id==="wayne35-featured"?"/wayne35":"/artists/"+a.id;
 return <main className="min-h-screen bg-[#070707] pb-32 pt-3 text-white">
  <div className="mx-auto max-w-6xl">
   <header className="flex items-end justify-between gap-4 px-4 pb-4 sm:px-6">
    <div><p className="text-[9px] font-black tracking-[.3em] text-red-400">THE MEMBERS DISTRICT</p><h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">Explore<span className="text-red-500">.</span></h1><p className="mt-1 text-xs text-zinc-500">Discover what’s moving through the District.</p></div>
    <span className="hidden text-[10px] font-black tracking-[.25em] text-zinc-600 sm:block">A KILLA KEN FOLK EXPERIENCE</span>
   </header>
   <div className="px-4 sm:px-6">
    <label className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#111] px-4 py-3 focus-within:border-red-500/60">
     <span className="text-lg text-red-400">⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search posts, music, videos, events and drops" className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-zinc-600" aria-label="Search TMD"/>
     {query&&<button type="button" onClick={()=>setQuery("")} className="text-xs font-bold text-zinc-400">Clear</button>}
    </label>
   </div>
   <nav aria-label="Explore categories" className="sticky top-0 z-20 mt-4 flex overflow-x-auto border-y border-white/10 bg-[#070707]/95 px-2 backdrop-blur scrollbar-none">
    {categories.map(item=>item.id==="merch"?<Link key={item.id} href="/closet" aria-label="Open the TMD Merch Store" className="relative shrink-0 px-4 py-4 text-xs font-bold text-zinc-500 transition hover:text-white">Merch</Link>:<button key={item.id} type="button" onClick={()=>setCategory(item.id)} aria-pressed={category===item.id} className={"relative shrink-0 px-4 py-4 text-xs font-bold transition "+(category===item.id?"text-white":"text-zinc-500 hover:text-zinc-200")}>{item.label}{category===item.id&&<span className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-red-500"/>}</button>)}
   </nav>
   {!loading&&(category==="all"||category==="artists")&&artists.length>0&&<section className="mt-5 px-4 sm:px-6">
    <div className="mb-4 flex items-end justify-between"><div><p className="text-[9px] font-black tracking-[.3em] text-red-400">THE PEOPLE MOVING THE DISTRICT</p><h2 className="mt-1 text-2xl font-black">Meet the artists</h2><p className="mt-1 text-xs text-zinc-500">Discover the voices and faces behind TMD.</p></div><span className="text-[10px] text-zinc-500">{artists.length} artists</span></div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{artists.filter(a=>!needle||(a.stage_name+" "+(a.bio||"")).toLowerCase().includes(needle)).map(a=><Link key={a.id} href={artistHref(a)} className="group overflow-hidden rounded-2xl border border-white/10 bg-[#101010] transition hover:border-red-500/40">
      <div className="relative aspect-[4/5] overflow-hidden bg-[#191919]">{a.cover_url&&<img src={a.cover_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-55 transition duration-500 group-hover:scale-105"/>}{a.avatar_url?<img src={a.avatar_url} alt={a.stage_name} className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"/>:<div className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_50%_25%,#481919,#111_68%)] text-6xl font-black text-white/25">{a.stage_name.slice(0,1).toUpperCase()}</div>}<div className="absolute inset-0 bg-gradient-to-t from-black via-black/10 to-transparent"/><span className="absolute bottom-3 left-3 rounded-full border border-red-400/40 bg-black/65 px-2.5 py-1 text-[8px] font-black tracking-[.16em] text-red-200">TMD ARTIST</span></div>
      <div className="p-3"><h3 className="truncate text-sm font-black">{a.stage_name}</h3><p className="mt-1 line-clamp-2 min-h-8 text-[10px] leading-4 text-zinc-500">{a.bio||"Explore music, videos and moments from this artist."}</p><span className="mt-3 inline-block text-[10px] font-bold text-zinc-200 group-hover:text-red-300">View artist ↗</span></div>
    </Link>)}</div>
   </section>}
   {notice&&<p role="status" className="border-b border-white/10 px-4 py-3 text-xs text-zinc-400">{notice}</p>}
   {loading&&<div className="space-y-5 p-4"><div className="h-64 animate-pulse rounded-3xl bg-white/[.05]"/><div className="flex gap-3 overflow-hidden">{[1,2,3].map(x=><div key={x} className="h-40 w-36 shrink-0 animate-pulse rounded-2xl bg-white/[.05]"/>)}</div></div>}
   {!loading&&<div className="space-y-9 pt-5">
    {(category==="all"||category==="events")&&visibleAnnouncements.length>0&&<section className="px-4 sm:px-6"><div className="mb-3"><p className="text-[9px] font-black tracking-[.3em] text-red-400">FROM THE TMD OFFICE</p><h2 className="mt-1 text-xl font-black">District announcements</h2></div><div className="grid gap-3 sm:grid-cols-2">{visibleAnnouncements.map(item=><article key={item.id} className="rounded-2xl border border-red-500/20 bg-[linear-gradient(120deg,rgba(110,20,20,.18),#111_60%)] p-4"><p className="text-[8px] font-black tracking-[.2em] text-red-300">OFFICIAL UPDATE</p><h3 className="mt-2 text-base font-black">{item.title}</h3><p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-zinc-300">{item.body}</p><p className="mt-3 text-[9px] text-zinc-600">{new Date(item.created_at).toLocaleDateString(undefined,{month:"short",day:"numeric"})}</p></article>)}</div></section>}
    {(category==="all"||category==="artists")&&visiblePosts.length>0&&<section className="px-4 sm:px-6">
     <div className="mb-4 flex items-end justify-between"><div><p className="text-[9px] font-black tracking-[.3em] text-red-400">HAPPENING IN THE DISTRICT</p><h2 className="mt-1 text-2xl font-black">The latest</h2></div><span className="text-[10px] text-zinc-500">Live from TMD</span></div>
     <div className="divide-y divide-white/10 border-y border-white/10">
      {visiblePosts.map(post=><article key={post.id} className="py-5">
       <div className="flex items-center gap-3">
        {post.avatar_url?<img src={post.avatar_url} alt="" className="h-11 w-11 rounded-[12px] border-2 border-red-500/70 object-cover"/>:<div className="grid h-11 w-11 place-items-center rounded-[12px] border-2 border-red-500/70 bg-[#242424] text-sm font-black">{post.author_name.slice(0,1).toUpperCase()}</div>}
        <div className="min-w-0 flex-1"><p className="truncate text-sm font-black">{post.author_name}</p><p className="text-[10px] text-zinc-500">{post.category} · {new Date(post.created_at).toLocaleDateString(undefined,{month:"short",day:"numeric"})}</p></div>
        <span className="text-red-400">•••</span>
       </div>
       {post.body&&<p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-zinc-200">{post.body}</p>}
       {post.media_url&&(post.media_type==="video"?<video src={post.media_url} controls playsInline preload="metadata" className="mt-3 max-h-[520px] w-full rounded-2xl bg-black object-contain"/>:<img src={post.media_url} alt="" className="mt-3 max-h-[520px] w-full rounded-2xl object-cover"/>)}
       <TMDPostActions postId={post.id} initialLikeCount={post.likes} initiallyLiked={post.liked} currentUserId={userId} onLike={toggleLike} post={{...post,display_name:post.author_name}}/>
      </article>)}
     </div>
    </section>}
    {showMusic&&visibleReleases.length>0&&<section>
     <div className="mb-4 flex items-end justify-between px-4 sm:px-6"><div><p className="text-[9px] font-black tracking-[.3em] text-red-400">FRESH FROM THE DISTRICT</p><h2 className="mt-1 text-xl font-black sm:text-2xl">{category==="videos"?"Watch something":"New music & videos"}</h2></div><Link href="/music" className="text-[10px] font-bold text-red-400">Open music ↗</Link></div>
     <div className="grid gap-3 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-3">
      {visibleReleases.slice(0,6).map(x=><article key={x.id} className="group flex min-h-32 gap-3 overflow-hidden rounded-2xl border border-white/10 bg-[#111] p-3 transition hover:border-red-500/30 hover:bg-[#151010]">
       <div className="grid h-24 w-24 shrink-0 place-items-center rounded-xl border border-red-500/20 bg-[radial-gradient(circle_at_50%_20%,#4b1717,#130909_70%)] text-3xl text-red-300">{x.submission_type==="song"?"♫":"▶"}</div>
       <div className="flex min-w-0 flex-1 flex-col justify-center"><p className="text-[9px] font-black tracking-[.2em] text-red-400">{x.submission_type==="song"?"NEW MUSIC":"NEW VIDEO"}</p><h3 className="mt-1 line-clamp-2 text-sm font-black">{x.title}</h3><p className="mt-1 text-[10px] text-zinc-500">{artistName(x.artist_id)} · {new Date(x.created_at).toLocaleDateString(undefined,{month:"short",day:"numeric"})}</p><Link href={x.submission_type==="song"?"/music":"/series"} className="mt-3 text-[10px] font-bold text-zinc-300 group-hover:text-red-300">{x.submission_type==="song"?"Listen in TMD Music":"Watch on TMD Series"} ↗</Link></div>
      </article>)}
     </div>
    </section>}
    {showEvents&&visibleEvents.length>0&&<section>
     <div className="mb-4 flex items-end justify-between px-4 sm:px-6"><div><p className="text-[9px] font-black tracking-[.3em] text-red-400">OUT IN THE WORLD</p><h2 className="mt-1 text-xl font-black sm:text-2xl">District events</h2></div></div>
     <div className="flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:px-6">{visibleEvents.map(x=><article key={x.id} className="w-[260px] shrink-0 snap-start rounded-2xl border border-white/10 bg-[#111] p-4"><div className="flex items-start justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.2em] text-red-400">DISTRICT EVENT</p><h3 className="mt-2 text-lg font-black">{x.title}</h3></div><div className="rounded-xl bg-red-600/15 px-3 py-2 text-center text-xs font-black text-red-300">{x.event_date?new Date(x.event_date).toLocaleDateString(undefined,{month:"short",day:"numeric"}):"TBA"}</div></div>{x.description&&<p className="mt-3 line-clamp-2 text-xs leading-5 text-zinc-400">{x.description}</p>}<p className="mt-4 text-[10px] text-zinc-500">{x.location||"Location to be announced"}</p></article>)}</div>
    </section>}
    {showGear&&visibleMerch.length>0&&<section>
     <div className="mb-4 flex items-end justify-between px-4 sm:px-6"><div><p className="text-[9px] font-black tracking-[.3em] text-red-400">DISTRICT EXCLUSIVES</p><h2 className="mt-1 text-xl font-black sm:text-2xl">Latest merch drops</h2></div><Link href="/closet" className="text-[10px] font-bold text-red-400">Visit TMD Closet ↗</Link></div>
     <div className="mx-4 rounded-2xl border border-white/10 bg-[#111] p-4 sm:mx-6"><p className="text-xs text-zinc-400">Browse the full collection with product details, front and back views, size and color choices, and your shopping bag.</p><Link href="/closet" className="mt-3 inline-flex rounded-full bg-red-500 px-5 py-3 text-[10px] font-black text-white">SHOP ALL TMD MERCH ↗</Link></div>
    </section>}
    {category==="artists"&&artists.length===0&&visiblePosts.length===0&&<EmptyExplore title="The artist roster is loading up." detail="Approved TMD artist profiles will appear here as they go live."/>}{category==="music"&&visibleReleases.length===0&&<EmptyExplore title="New music is on the way." detail="Approved TMD releases will appear here when they are published." action="/music" actionLabel="Open TMD Music"/>}{category==="videos"&&visibleReleases.length===0&&<EmptyExplore title="The next video is coming." detail="Published artist videos will show up in this section." action="/series" actionLabel="Open TMD Series"/>}{category==="events"&&visibleEvents.length===0&&visibleAnnouncements.length===0&&<EmptyExplore title="No District events posted yet." detail="New shows, pop-ups and community experiences will appear here."/>}{category==="merch"&&visibleMerch.length===0&&<EmptyExplore title="The next drop is being prepared." detail="Published TMD pieces will appear in the storefront." action="/closet" actionLabel="Open the TMD Closet"/>}{category==="all"&&!hasVisibleContent&&<div className="mx-4 rounded-3xl border border-white/10 bg-[#101010] px-5 py-16 text-center sm:mx-6"><p className="text-2xl font-black">The next discovery is coming.</p><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-zinc-500">Explore active TMD artists above, then check back as new music, videos, events and drops are released.</p></div>}
   </div>}
   <footer className="mt-12 border-t border-white/10 px-4 py-6 sm:px-6"><p className="text-[9px] font-black tracking-[.25em] text-zinc-600">A KILLA KEN FOLK EXPERIENCE</p></footer>
  </div>
 </main>;
}

function EmptyExplore({title,detail,action,actionLabel}:{title:string;detail:string;action?:string;actionLabel?:string}){return <section className="mx-4 rounded-3xl border border-white/10 bg-[#101010] px-5 py-12 text-center sm:mx-6"><p className="text-xl font-black">{title}</p><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-zinc-500">{detail}</p>{action&&actionLabel&&<Link href={action} className="mt-5 inline-flex rounded-full border border-white/15 px-5 py-3 text-[10px] font-black text-white transition hover:border-red-500/50 hover:text-red-200">{actionLabel} ↗</Link>}</section>}
