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
 const featured=visibleArtists[0];
 const showArtists=category==="all"||category==="artists";
 const showMusic=category==="all"||category==="music"||category==="videos";
 const showEvents=category==="all"||category==="events";
 const showGear=category==="all"||category==="gear";
 const hasVisibleContent=(showArtists&&visibleArtists.length>0)||(showMusic&&visibleReleases.length>0)||(showEvents&&visibleEvents.length>0)||(showGear&&visibleMerch.length>0);
 const artistHref=(a:Artist)=>a.id==="wayne35-featured"?"/wayne35":"/artists/"+a.id;
 return <main className="min-h-screen bg-[#070707] pb-32 pt-3 text-white">
  <div className="mx-auto max-w-6xl">
   <header className="flex items-end justify-between gap-4 px-4 pb-4 sm:px-6">
    <div><p className="text-[9px] font-black tracking-[.3em] text-red-400">THE MEMBERS DISTRICT</p><h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">Explore<span className="text-red-500">.</span></h1><p className="mt-1 text-xs text-zinc-500">Find your next favorite thing in the District.</p></div>
    <span className="hidden text-[10px] font-black tracking-[.25em] text-zinc-600 sm:block">A KILLA KEN FOLK EXPERIENCE</span>
   </header>
   <div className="px-4 sm:px-6">
    <label className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#111] px-4 py-3 focus-within:border-red-500/60">
     <span className="text-lg text-red-400">⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search artists, music, videos, events and drops" className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-zinc-600" aria-label="Search TMD"/>
     {query&&<button type="button" onClick={()=>setQuery("")} className="text-xs font-bold text-zinc-400">Clear</button>}
    </label>
   </div>
   <nav aria-label="Explore categories" className="sticky top-0 z-20 mt-4 flex overflow-x-auto border-y border-white/10 bg-[#070707]/95 px-2 backdrop-blur scrollbar-none">
    {categories.map(item=><button key={item.id} type="button" onClick={()=>setCategory(item.id)} aria-pressed={category===item.id} className={"relative shrink-0 px-4 py-4 text-xs font-bold transition "+(category===item.id?"text-white":"text-zinc-500 hover:text-zinc-200")}>{item.label}{category===item.id&&<span className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-red-500"/>}</button>)}
   </nav>
   {notice&&<p role="status" className="border-b border-white/10 px-4 py-3 text-xs text-zinc-400">{notice}</p>}
   {loading&&<div className="space-y-5 p-4"><div className="h-64 animate-pulse rounded-3xl bg-white/[.05]"/><div className="flex gap-3 overflow-hidden">{[1,2,3].map(x=><div key={x} className="h-40 w-36 shrink-0 animate-pulse rounded-2xl bg-white/[.05]"/>)}</div></div>}
   {!loading&&<div className="space-y-9 pt-5">
    {category==="all"&&featured&&<section className="px-4 sm:px-6">
     <div className="relative isolate min-h-[300px] overflow-hidden rounded-[28px] border border-white/10 bg-[#151515] sm:min-h-[390px]">
      {featured.cover_url&&<img src={featured.cover_url} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover"/>}
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black via-black/75 to-black/10"/>
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-transparent to-black/10"/>
      <div className="flex min-h-[300px] max-w-xl flex-col justify-end p-6 sm:min-h-[390px] sm:p-9">
       <p className="text-[9px] font-black tracking-[.35em] text-red-300">IN THE SPOTLIGHT</p>
       <div className="mt-3 flex items-center gap-2"><h2 className="text-3xl font-black sm:text-5xl">{featured.stage_name}</h2><VerifiedBadge className="h-4 w-4" label="TMD verified artist"/></div>
       <p className="mt-3 line-clamp-3 max-w-md text-sm leading-6 text-zinc-300">{featured.bio||"Meet the artists shaping The Members District."}</p>
       <div className="mt-6 flex flex-wrap gap-3"><Link href={artistHref(featured)} className="rounded-full bg-red-600 px-6 py-3 text-xs font-black text-white transition hover:bg-red-500">View artist <span aria-hidden="true">↗</span></Link><button type="button" onClick={()=>toggleSave(featured.id)} className="rounded-full border border-white/25 bg-black/35 px-5 py-3 text-xs font-bold text-white">{saved.includes(featured.id)?"Saved ✓":"＋ Save artist"}</button></div>
      </div>
      {featured.avatar_url&&<img src={featured.avatar_url} alt="" className="absolute bottom-5 right-5 hidden h-28 w-28 rounded-2xl border border-white/20 object-cover shadow-2xl sm:block"/>}
     </div>
    </section>}
    {showArtists&&visibleArtists.length>0&&<section>
     <div className="mb-4 flex items-end justify-between px-4 sm:px-6"><div><p className="text-[9px] font-black tracking-[.3em] text-red-400">THE PEOPLE</p><h2 className="mt-1 text-xl font-black sm:text-2xl">Artists to know</h2></div><span className="text-[10px] text-zinc-500">{visibleArtists.length} in the District</span></div>
     <div className="flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:px-6">
      {visibleArtists.map(a=><article key={a.id} className="w-[190px] shrink-0 snap-start overflow-hidden rounded-2xl border border-white/10 bg-[#111]">
       <Link href={artistHref(a)} className="relative block h-28 bg-[#191919]">{a.cover_url&&<img src={a.cover_url} alt="" className="h-full w-full object-cover opacity-80"/>}<div className="absolute -bottom-7 left-3 h-14 w-14 overflow-hidden rounded-full border-2 border-[#111] bg-zinc-800">{a.avatar_url?<img src={a.avatar_url} alt="" className="h-full w-full object-cover"/>:<span className="grid h-full place-items-center font-black">{a.stage_name.slice(0,1)}</span>}</div></Link>
       <div className="px-3 pb-3 pt-9"><div className="flex items-center gap-1"><Link href={artistHref(a)} className="truncate text-sm font-black">{a.stage_name}</Link><VerifiedBadge className="h-3.5 w-3.5 shrink-0" label="TMD verified artist"/></div><p className="mt-1 line-clamp-2 min-h-8 text-[10px] leading-4 text-zinc-500">{a.bio||"Artist in The Members District."}</p><div className="mt-3 flex items-center justify-between"><Link href={artistHref(a)} className="text-[10px] font-bold text-red-400">Profile ↗</Link><button type="button" onClick={()=>toggleSave(a.id)} className="text-[10px] font-bold text-zinc-500">{saved.includes(a.id)?"Saved ✓":"＋ Save"}</button></div></div>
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
     <div className="mb-4 flex items-end justify-between px-4 sm:px-6"><div><p className="text-[9px] font-black tracking-[.3em] text-red-400">DISTRICT EXCLUSIVES</p><h2 className="mt-1 text-xl font-black sm:text-2xl">Latest drops</h2></div><Link href="/store" className="text-[10px] font-bold text-red-400">Visit store ↗</Link></div>
     <div className="grid grid-cols-2 gap-3 px-4 sm:grid-cols-3 sm:px-6 lg:grid-cols-4">{visibleMerch.slice(0,8).map(x=><article key={x.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#111]">{x.image_url?<img src={x.image_url} alt={x.title} className="aspect-[4/5] w-full object-cover"/>:<div className="grid aspect-[4/5] place-items-center bg-[#171717] text-3xl font-black text-zinc-600">TMD</div>}<div className="p-3"><p className="text-[9px] font-black tracking-[.18em] text-red-400">{x.drop_name||"TMD DROP"}</p><h3 className="mt-1 line-clamp-1 text-sm font-black">{x.title}</h3><div className="mt-3 flex items-center justify-between gap-2"><span className="text-xs font-black">{x.price==null?"Coming soon":"$"+Number(x.price).toFixed(2)}</span>{x.product_url&&x.stock_quantity>0&&<a href={x.product_url} target="_blank" rel="noreferrer" className="text-[10px] font-bold text-red-400">Shop ↗</a>}</div></div></article>)}</div>
    </section>}
    {!hasVisibleContent&&<div className="mx-4 rounded-3xl border border-white/10 bg-[#101010] px-5 py-16 text-center sm:mx-6"><p className="text-2xl font-black">The next discovery is coming.</p><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-zinc-500">New artists, sounds, events and District drops will show up here as they are published.</p></div>}
   </div>}
   <footer className="mt-12 border-t border-white/10 px-4 py-6 sm:px-6"><p className="text-[9px] font-black tracking-[.25em] text-zinc-600">A KILLA KEN FOLK EXPERIENCE</p></footer>
  </div>
 </main>;
}
