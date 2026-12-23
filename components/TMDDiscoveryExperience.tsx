"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import VerifiedBadge from "@/components/VerifiedBadge";

type Artist = { id:string; user_id:string|null; stage_name:string; bio:string|null; photo_url:string|null; cover_url:string|null; avatar_url:string|null };
type Release = { id:string; artist_id:string|null; title:string; submission_type:"song"|"video"; created_at:string };
type EventItem = { id:string; title:string; description:string|null; location:string|null; event_date:string|null };
type Merch = { id:string; title:string; description:string|null; price:number|null; image_url:string|null; product_url:string|null; stock_quantity:number; drop_name:string|null };

type Category = "all"|"artists"|"music"|"videos"|"events"|"gear";
const categories:{id:Category;label:string;mark:string}[]=[
 {id:"all",label:"Everything",mark:"✳"},{id:"artists",label:"Artists",mark:"◉"},{id:"music",label:"Music",mark:"♫"},
 {id:"videos",label:"Watch",mark:"▶"},{id:"events",label:"Experiences",mark:"⌁"},{id:"gear",label:"Drops",mark:"✦"}
];

export default function TMDDiscoveryExperience(){
 const [category,setCategory]=useState<Category>("all");
 const [query,setQuery]=useState("");
 const [artists,setArtists]=useState<Artist[]>([]);
 const [releases,setReleases]=useState<Release[]>([]);
 const [events,setEvents]=useState<EventItem[]>([]);
 const [merch,setMerch]=useState<Merch[]>([]);
 const [saved,setSaved]=useState<string[]>([]);
 const [loading,setLoading]=useState(true);
 const [notice,setNotice]=useState("");
 useEffect(()=>{
  try{setSaved(JSON.parse(localStorage.getItem("tmd:explore-saved")||"[]"));}catch{setSaved([]);}
  const db=createClient();let active=true;
  async function load(){
   if(!db){setLoading(false);setNotice("Discovery shelves will fill as TMD content is connected.");return;}
   try{
    const [a,r,e,m]=await Promise.all([
     db.from("artist_profiles").select("id,user_id,stage_name,bio,photo_url,cover_url").eq("status","active").order("created_at",{ascending:false}),
     db.from("submissions").select("id,artist_id,title,submission_type,created_at").eq("status","approved").in("submission_type",["song","video"]).order("created_at",{ascending:false}),
     db.from("events").select("id,title,description,location,event_date").eq("status","published").order("event_date",{ascending:true}),
     db.from("merch_items").select("id,title,description,price,image_url,product_url,stock_quantity,drop_name").eq("status","published").order("created_at",{ascending:false})
    ]);
    if(!active)return;
    if(a.error)throw a.error;
    const rows=(a.data||[]) as Artist[];
    const ids=rows.map(x=>x.user_id).filter((x):x is string=>Boolean(x));
    let profiles:{user_id:string;avatar_url:string|null;cover_url:string|null}[]=[];
    if(ids.length){const p=await db.from("member_profiles").select("user_id,avatar_url,cover_url").in("user_id",ids);profiles=p.data||[];}
    const map=new Map(profiles.map(x=>[x.user_id,x]));
    setArtists(rows.map(x=>({...x,avatar_url:map.get(x.user_id||"")?.avatar_url||x.photo_url,cover_url:map.get(x.user_id||"")?.cover_url||x.cover_url})));
    setReleases((r.data||[]) as Release[]);setEvents(e.data||[]);setMerch(m.data||[]);
    if(r.error||e.error||m.error)setNotice("Some shelves are still being stocked. Explore what's available now.");
   }catch{if(active)setNotice("A few discovery shelves couldn't load. Try again in a moment.");}
   finally{if(active)setLoading(false);}
  }
  void load();return()=>{active=false;};
 },[]);
 const artistName=(id:string|null)=>artists.find(x=>x.id===id)?.stage_name||"TMD Artist";
 const needle=query.trim().toLowerCase();
 const visibleArtists=useMemo(()=>artists.filter(x=>!needle||(x.stage_name+" "+(x.bio||"")).toLowerCase().includes(needle)),[artists,needle]);
 const visibleReleases=useMemo(()=>releases.filter(x=>(category==="all"||(category==="music"&&x.submission_type==="song")||(category==="videos"&&x.submission_type==="video"))&&(!needle||(x.title+" "+artistName(x.artist_id)).toLowerCase().includes(needle))),[releases,category,needle,artists]);
 const visibleEvents=useMemo(()=>events.filter(x=>!needle||(x.title+" "+(x.description||"")+" "+(x.location||"")).toLowerCase().includes(needle)),[events,needle]);
 const visibleMerch=useMemo(()=>merch.filter(x=>!needle||(x.title+" "+(x.description||"")+" "+(x.drop_name||"")).toLowerCase().includes(needle)),[merch,needle]);
 function toggleSave(id:string){setSaved(current=>{const next=current.includes(id)?current.filter(x=>x!==id):[...current,id];localStorage.setItem("tmd:explore-saved",JSON.stringify(next));return next;});}
 const showArtists=category==="all"||category==="artists";
 const showMusic=category==="all"||category==="music"||category==="videos";
 const showEvents=category==="all"||category==="events";
 const showGear=category==="all"||category==="gear";
 return <main className="min-h-screen bg-black px-4 pb-32 pt-5 text-white sm:px-6">
  <div className="mx-auto max-w-6xl">
   <header className="flex items-end justify-between gap-4 border-b border-white/10 pb-5">
    <div><p className="text-[9px] font-black tracking-[.34em] text-red-300">THE MEMBERS DISTRICT</p><h1 className="mt-2 text-3xl font-black tracking-tight sm:text-5xl">EXPLORE<span className="text-red-400">.</span></h1><p className="mt-2 max-w-lg text-sm text-zinc-400">Find your next favorite artist, song, story or District experience.</p></div>
    <span className="hidden rounded-full border border-red-300/20 bg-red-400/[.06] px-3 py-2 text-[9px] font-black tracking-widest text-red-200 sm:block">DISCOVERY ENGINE</span>
   </header>
   <section className="mt-6 rounded-[26px] border border-red-300/20 bg-[radial-gradient(ellipse_at_85%_0%,rgba(220,38,38,.2),transparent_45%),linear-gradient(120deg,#1b0c0c,#090909_70%)] p-5 sm:p-8">
    <p className="text-[9px] font-black tracking-[.28em] text-red-300">WHAT ARE YOU IN THE MOOD FOR?</p>
    <div className="mt-4 flex items-center gap-3 rounded-2xl border border-white/15 bg-black/60 px-4 py-3 focus-within:border-red-300/60">
     <span className="text-xl text-zinc-500">⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search artists, music, videos, events, drops…" className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-zinc-600" aria-label="Search TMD discovery"/>
     {query&&<button onClick={()=>setQuery("")} className="text-xs font-bold text-zinc-400">Clear</button>}
    </div>
    <div className="mt-4 flex gap-2 overflow-x-auto pb-1">{categories.map(item=><button key={item.id} onClick={()=>setCategory(item.id)} aria-pressed={category===item.id} className={"flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold transition "+(category===item.id?"bg-white text-black":"border border-white/10 bg-white/[.04] text-zinc-300 hover:border-red-300/30")}><span>{item.mark}</span>{item.label}</button>)}</div>
   </section>
   {notice&&<p role="status" className="mt-4 rounded-xl border border-white/10 bg-white/[.04] p-3 text-xs text-zinc-300">{notice}</p>}
   {loading&&<div className="mt-7 grid gap-3 sm:grid-cols-3"><div className="h-48 animate-pulse rounded-2xl bg-white/[.04]"/><div className="h-48 animate-pulse rounded-2xl bg-white/[.04]"/><div className="h-48 animate-pulse rounded-2xl bg-white/[.04]"/></div>}
   {!loading&&<div className="mt-8 space-y-10">
    {showArtists&&<section><div className="mb-4 flex items-end justify-between"><div><p className="text-[9px] font-black tracking-[.28em] text-red-300">MEET THE ROSTER</p><h2 className="mt-1 text-2xl font-black">Artists to know</h2></div><span className="text-[10px] text-zinc-500">{visibleArtists.length} FOUND</span></div>
     {visibleArtists.length?<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{visibleArtists.map(a=><article key={a.id} className="overflow-hidden rounded-[22px] border border-white/10 bg-[#0d0d0d] transition hover:border-red-300/30">
      <div className="relative h-32 bg-[radial-gradient(ellipse_at_70%_15%,rgba(220,38,38,.22),transparent_55%),#151010]">{a.cover_url&&<img src={a.cover_url} alt="" className="h-full w-full object-cover"/>}<div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent"/><span className="absolute bottom-3 left-4 text-[9px] font-black tracking-widest text-red-200">TMD ARTIST</span></div>
      <div className="relative px-4 pb-4"><div className="-mt-8 h-16 w-16 overflow-hidden rounded-full border-4 border-[#0d0d0d] bg-zinc-900">{a.avatar_url?<img src={a.avatar_url} alt="" className="h-full w-full object-cover"/>:<span className="flex h-full items-center justify-center text-xl font-black">{a.stage_name.slice(0,1)}</span>}</div>
       <div className="mt-3 flex items-center gap-1"><h3 className="text-lg font-black">{a.stage_name}</h3><VerifiedBadge className="h-4 w-4" label="TMD verified artist"/></div><p className="mt-2 line-clamp-2 min-h-10 text-xs leading-5 text-zinc-400">{a.bio||"Artist in The Members District."}</p>
       <div className="mt-4 flex gap-2"><Link href={a.id==="wayne35-featured"?"/wayne35":"/artists/"+a.id} className="rounded-full bg-white px-4 py-2.5 text-[10px] font-black text-black">Enter profile</Link><button onClick={()=>toggleSave(a.id)} aria-pressed={saved.includes(a.id)} className="rounded-full border border-white/15 px-4 py-2.5 text-[10px] font-bold">{saved.includes(a.id)?"Saved ✓":"Save"}</button></div>
      </div></article>)}</div>:<Empty text="No artists match that search yet."/>}
    </section>}
    {showMusic&&<section><div className="mb-4 flex items-end justify-between"><div><p className="text-[9px] font-black tracking-[.28em] text-red-300">THE SOUND & THE SCREEN</p><h2 className="mt-1 text-2xl font-black">{category==="videos"?"Watch something new":"Fresh from TMD"}</h2></div><Link href="/wayne35" className="text-[10px] font-bold text-red-200">Open music ↗</Link></div>
     {visibleReleases.length?<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{visibleReleases.map(x=><article key={x.id} className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-4"><div className="flex items-center gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[radial-gradient(ellipse_at_70%_15%,rgba(220,38,38,.25),transparent_65%),#171010] text-2xl">{x.submission_type==="song"?"♫":"▶"}</span><div className="min-w-0 flex-1"><p className="text-[9px] font-black tracking-widest text-red-200">{x.submission_type==="song"?"TMD MUSIC":"TMD VIDEO"}</p><h3 className="truncate text-sm font-black">{x.title}</h3><p className="mt-1 text-[10px] text-zinc-500">{artistName(x.artist_id)}</p></div></div>
      {x.submission_type==="song"?<audio controls preload="none" className="mt-4 h-8 w-full" src={"/api/releases/"+encodeURIComponent(x.id)}>Audio playback isn't supported.</audio>:<Link href="/series" className="mt-4 inline-flex rounded-full border border-white/15 px-4 py-2 text-[10px] font-bold">Watch TMD Originals ↗</Link>}
     </article>)}</div>:<Empty text="No releases match that search yet."/>}
    </section>}
    {showEvents&&<section><div className="mb-4"><p className="text-[9px] font-black tracking-[.28em] text-red-300">OUT IN THE WORLD</p><h2 className="mt-1 text-2xl font-black">Experiences worth showing up for</h2></div>
     {visibleEvents.length?<div className="grid gap-3 sm:grid-cols-2">{visibleEvents.map(x=><article key={x.id} className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-5"><p className="text-[9px] font-black tracking-widest text-red-200">TMD EXPERIENCE</p><h3 className="mt-3 text-lg font-black">{x.title}</h3><p className="mt-2 text-xs leading-5 text-zinc-400">{x.description}</p><p className="mt-4 text-[10px] text-zinc-300">{x.event_date?new Date(x.event_date).toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}):"Date to be announced"}{x.location?" · "+x.location:""}</p></article>)}</div>:<Empty text="No experiences match that search yet."/>}
    </section>}
    {showGear&&<section><div className="mb-4"><p className="text-[9px] font-black tracking-[.28em] text-red-300">THE DISTRICT STORE</p><h2 className="mt-1 text-2xl font-black">Pieces with a story</h2></div>
     {visibleMerch.length?<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{visibleMerch.map(x=><article key={x.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#0d0d0d]">{x.image_url?<img src={x.image_url} alt={x.title} className="aspect-[4/3] w-full object-cover"/>:<div className="flex aspect-[4/3] items-center justify-center bg-[#151010] text-4xl font-black tracking-widest text-zinc-600">TMD</div>}<div className="p-4">{x.drop_name&&<p className="text-[9px] font-black tracking-widest text-red-200">{x.drop_name}</p>}<h3 className="mt-2 text-lg font-black">{x.title}</h3><p className="mt-2 text-xs text-zinc-400">{x.description}</p><div className="mt-4 flex items-center justify-between"><span className="text-sm font-black">{x.price==null?"Coming soon":"$"+Number(x.price).toFixed(2)}</span>{x.product_url&&x.stock_quantity>0&&<a href={x.product_url} target="_blank" rel="noreferrer" className="rounded-full bg-white px-4 py-2 text-[10px] font-black text-black">View drop ↗</a>}</div></div></article>)}</div>:<Empty text="No drops match that search yet."/>}
    </section>}
   </div>}
   <footer className="mt-12 flex items-center justify-between gap-3 border-t border-white/10 pt-5"><p className="text-[9px] font-black tracking-[.25em] text-zinc-600">A KILLA KEN FOLK EXPERIENCE</p><Link href="/district" className="text-[10px] font-bold text-red-200">Find your people in the District ↗</Link></footer>
  </div>
 </main>;
}
function Empty({text}:{text:string}){return <div className="rounded-2xl border border-dashed border-white/15 px-6 py-10 text-center text-xs text-zinc-500">{text}</div>}
