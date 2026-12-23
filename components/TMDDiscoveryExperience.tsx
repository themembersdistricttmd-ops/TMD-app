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
const categories:{id:Category;label:string}[]=[
 {id:"all",label:"For you"},{id:"artists",label:"Artists"},{id:"music",label:"Music"},
 {id:"videos",label:"Videos"},{id:"events",label:"Events"},{id:"gear",label:"Drops"}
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
   if(!db){setLoading(false);setNotice("Explore is waiting for District content.");return;}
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
    if(r.error||e.error||m.error)setNotice("Some District content is still being added.");
   }catch{if(active)setNotice("Explore couldn't load everything. Try again in a moment.");}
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
 const hasVisibleContent=(showArtists&&visibleArtists.length>0)||(showMusic&&visibleReleases.length>0)||(showEvents&&visibleEvents.length>0)||(showGear&&visibleMerch.length>0);
 return <main className="min-h-screen bg-black px-0 pb-32 pt-3 text-white">
  <div className="mx-auto max-w-3xl">
   <header className="px-4 pb-3">
    <div className="flex items-center justify-between">
     <div><p className="text-[9px] font-black tracking-[.28em] text-red-400">THE MEMBERS DISTRICT</p><h1 className="mt-1 text-2xl font-black tracking-tight">Explore<span className="text-red-500">.</span></h1></div>
     <span className="text-[10px] font-bold tracking-widest text-zinc-500">TMD</span>
    </div>
    <label className="mt-4 flex items-center gap-3 rounded-full border border-white/10 bg-[#111] px-4 py-3 focus-within:border-red-500/60">
     <span className="text-zinc-500">⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search TMD" className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-zinc-600" aria-label="Search TMD"/>
     {query&&<button type="button" onClick={()=>setQuery("")} className="text-xs font-bold text-zinc-400">Clear</button>}
    </label>
   </header>
   <nav aria-label="Explore categories" className="sticky top-0 z-20 flex overflow-x-auto border-y border-white/10 bg-black/95 px-2 backdrop-blur scrollbar-none">
    {categories.map(item=><button key={item.id} type="button" onClick={()=>setCategory(item.id)} aria-pressed={category===item.id} className={"relative shrink-0 px-4 py-4 text-xs font-bold transition "+(category===item.id?"text-white":"text-zinc-500 hover:text-zinc-200")}>{item.label}{category===item.id&&<span className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-red-500"/>}</button>)}
   </nav>
   {notice&&<p role="status" className="border-b border-white/10 px-4 py-3 text-xs text-zinc-400">{notice}</p>}
   {loading&&<div className="space-y-4 p-4"><div className="h-16 animate-pulse rounded-xl bg-white/[.04]"/><div className="h-44 animate-pulse rounded-xl bg-white/[.04]"/><div className="h-24 animate-pulse rounded-xl bg-white/[.04]"/></div>}
   {!loading&&<div className="divide-y divide-white/10">
    {showArtists&&visibleArtists.map(a=><article key={a.id} className="flex gap-3 px-4 py-4 transition hover:bg-white/[.025]">
     <Link href={a.id==="wayne35-featured"?"/wayne35":"/artists/"+a.id} className="h-12 w-12 shrink-0 overflow-hidden rounded-full bg-zinc-900">{a.avatar_url?<img src={a.avatar_url} alt="" className="h-full w-full object-cover"/>:<span className="flex h-full items-center justify-center font-black">{a.stage_name.slice(0,1)}</span>}</Link>
     <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-1"><Link href={a.id==="wayne35-featured"?"/wayne35":"/artists/"+a.id} className="text-sm font-black hover:underline">{a.stage_name}</Link><VerifiedBadge className="h-3.5 w-3.5" label="TMD verified artist"/><span className="text-[10px] text-zinc-600">· Artist</span></div>
      <p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-400">{a.bio||"Artist in The Members District."}</p>
      {a.cover_url&&<Link href={a.id==="wayne35-featured"?"/wayne35":"/artists/"+a.id} className="mt-3 block max-h-44 overflow-hidden rounded-xl border border-white/10"><img src={a.cover_url} alt="" className="max-h-44 w-full object-cover"/></Link>}
      <div className="mt-3 flex items-center gap-4"><Link href={a.id==="wayne35-featured"?"/wayne35":"/artists/"+a.id} className="text-[10px] font-bold text-red-400">View profile</Link><button type="button" onClick={()=>toggleSave(a.id)} className="text-[10px] font-bold text-zinc-500">{saved.includes(a.id)?"Saved ✓":"Save artist"}</button></div>
     </div>
    </article>)}
    {showMusic&&visibleReleases.map(x=><article key={x.id} className="flex gap-3 px-4 py-4 hover:bg-white/[.025]">
     <div className="grid h-12 w-12 shrink-0 place-items-center rounded-lg border border-red-500/20 bg-[#170b0b] text-xl text-red-300">{x.submission_type==="song"?"♫":"▶"}</div>
     <div className="min-w-0 flex-1"><p className="text-[9px] font-black tracking-widest text-red-400">{x.submission_type==="song"?"NEW MUSIC":"NEW VIDEO"}</p><h2 className="mt-1 truncate text-sm font-black">{x.title}</h2><p className="mt-1 text-[10px] text-zinc-500">{artistName(x.artist_id)} · {new Date(x.created_at).toLocaleDateString(undefined,{month:"short",day:"numeric"})}</p>
      {x.submission_type==="song"?<audio controls preload="none" className="mt-3 h-8 w-full" src={"/api/releases/"+encodeURIComponent(x.id)}>Audio playback isn't supported.</audio>:<Link href="/series" className="mt-3 inline-flex text-[10px] font-bold text-red-400">Watch video ↗</Link>}
     </div>
    </article>)}
    {showEvents&&visibleEvents.map(x=><article key={x.id} className="flex gap-3 px-4 py-4 hover:bg-white/[.025]"><div className="grid h-12 w-12 shrink-0 place-items-center rounded-lg border border-white/10 bg-[#111] text-xs font-black text-red-400">{x.event_date?new Date(x.event_date).toLocaleDateString(undefined,{month:"short",day:"numeric"}):"TMD"}</div><div className="min-w-0 flex-1"><p className="text-[9px] font-black tracking-widest text-red-400">DISTRICT EVENT</p><h2 className="mt-1 text-sm font-black">{x.title}</h2>{x.description&&<p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-400">{x.description}</p>}<p className="mt-2 text-[10px] text-zinc-500">{x.event_date?new Date(x.event_date).toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}):"Date to be announced"}{x.location?" · "+x.location:""}</p></div></article>)}
    {showGear&&visibleMerch.map(x=><article key={x.id} className="flex gap-3 px-4 py-4 hover:bg-white/[.025]">{x.image_url?<img src={x.image_url} alt={x.title} className="h-20 w-20 shrink-0 rounded-lg object-cover"/>:<div className="grid h-20 w-20 shrink-0 place-items-center rounded-lg bg-[#151515] text-xl font-black text-zinc-600">TMD</div>}<div className="min-w-0 flex-1"><p className="text-[9px] font-black tracking-widest text-red-400">{x.drop_name||"TMD DROP"}</p><h2 className="mt-1 text-sm font-black">{x.title}</h2>{x.description&&<p className="mt-1 line-clamp-2 text-xs text-zinc-400">{x.description}</p>}<div className="mt-3 flex items-center justify-between"><span className="text-xs font-black">{x.price==null?"Coming soon":"$"+Number(x.price).toFixed(2)}</span>{x.product_url&&x.stock_quantity>0&&<a href={x.product_url} target="_blank" rel="noreferrer" className="text-[10px] font-bold text-red-400">View drop ↗</a>}</div></div></article>)}
    {!hasVisibleContent&&<div className="px-5 py-14 text-center"><p className="text-sm font-bold">Nothing here yet.</p><p className="mt-2 text-xs text-zinc-500">New artists, sounds and District activity will show up here.</p></div>}
   </div>}
   <footer className="border-t border-white/10 px-4 py-5"><p className="text-[9px] font-black tracking-[.25em] text-zinc-600">A KILLA KEN FOLK EXPERIENCE</p></footer>
  </div>
 </main>;
}
