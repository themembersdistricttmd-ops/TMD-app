"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import VerifiedBadge from "@/components/VerifiedBadge";
import TMDFeedVideo from "@/components/TMDFeedVideo";

type Artist={id:string;user_id:string|null;stage_name:string;bio:string|null;photo_url:string|null;cover_url:string|null;avatar_url:string|null};
type EventItem={id:string;title:string;description:string|null;location:string|null;event_date:string|null};
type Post={id:string;author_id:string;body:string|null;media_url:string|null;media_type:"image"|"video"|null;created_at:string;artist_id:string;artist_name:string;avatar_url:string|null};
type Space="home"|"circles"|"pulse"|"experiences";

export default function TMDCommunityExperience(){
 const [space,setSpace]=useState<Space>("home");
 const [artists,setArtists]=useState<Artist[]>([]);
 const [events,setEvents]=useState<EventItem[]>([]);
 const [posts,setPosts]=useState<Post[]>([]);
 const [following,setFollowing]=useState<string[]>([]);
 const [userId,setUserId]=useState<string|null>(null);
 const [interested,setInterested]=useState<string[]>([]);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState("");
 const [notice,setNotice]=useState("");
 useEffect(()=>{
  try{setInterested(JSON.parse(localStorage.getItem("tmd:community-interests")||"[]"));}catch{setInterested([]);}
  const db=createClient();let active=true;
  async function load(){
   if(!db){setLoading(false);return;}
   try{
    const {data:{user}}=await db.auth.getUser();
    if(!active)return;
    setUserId(user?.id||null);
    const [a,e,p,f]=await Promise.all([
     db.from("artist_profiles").select("id,user_id,stage_name,bio,photo_url,cover_url").eq("status","active").order("created_at",{ascending:false}),
     db.from("events").select("id,title,description,location,event_date").eq("status","published").order("event_date",{ascending:true}).limit(8),
     db.from("posts").select("id,author_id,body,media_url,media_type,created_at").eq("status","published").order("created_at",{ascending:false}).limit(12),
     user?db.from("member_follows").select("followed_id").eq("follower_id",user.id):Promise.resolve({data:[],error:null})
    ]);
    if(a.error)throw a.error;
    const artistRows=(a.data||[]) as Artist[];
    const ids=artistRows.map(x=>x.user_id).filter((x):x is string=>Boolean(x));
    let profiles:{user_id:string;avatar_url:string|null;cover_url:string|null}[]=[];
    if(ids.length){const r=await db.from("member_profiles").select("user_id,avatar_url,cover_url").in("user_id",ids);profiles=r.data||[];}
    const pm=new Map(profiles.map(x=>[x.user_id,x]));
    const nextArtists=artistRows.map(x=>({...x,avatar_url:pm.get(x.user_id||"")?.avatar_url||x.photo_url,cover_url:pm.get(x.user_id||"")?.cover_url||x.cover_url}));
    const artistByUser=new Map(nextArtists.filter(x=>x.user_id).map(x=>[x.user_id as string,x]));
    const raw=(p.data||[]).filter((x:any)=>artistByUser.has(x.author_id));
    const authorIds=[...new Set(raw.map((x:any)=>x.author_id))];
    const authorProfiles=authorIds.length?await db.from("member_profiles").select("user_id,avatar_url").in("user_id",authorIds):{data:[]};
    const avatarMap=new Map((authorProfiles.data||[]).map((x:any)=>[x.user_id,x.avatar_url]));
    if(!active)return;
    setArtists(nextArtists);
    setEvents(e.data||[]);
    setFollowing((f.data||[]).map((x:any)=>x.followed_id));
    setPosts(raw.map((x:any)=>{const artist=artistByUser.get(x.author_id)!;return {...x,artist_id:artist.id,artist_name:artist.stage_name,avatar_url:avatarMap.get(x.author_id)||artist.avatar_url};}));
    if(e.error||p.error)setNotice("Some community updates are still loading. You can explore the roster while they arrive.");
   }catch{if(active)setNotice("The community couldn't load right now. Please try again.");}
   finally{if(active)setLoading(false);}
  }
  void load();
  const channel=db?.channel("tmd-community-live").on("postgres_changes",{event:"INSERT",schema:"public",table:"posts"},()=>{if(active)void load();}).subscribe();
  return()=>{active=false;if(db&&channel)void db.removeChannel(channel);};
 },[]);
 const artistById=useMemo(()=>new Map(artists.map(x=>[x.id,x])),[artists]);
 async function toggleFollow(artist:Artist){
  const db=createClient();
  if(!userId){window.location.href="/join?mode=login&next="+encodeURIComponent("/district");return;}
  if(!db||!artist.user_id||busy===artist.id)return;
  const isFollowing=following.includes(artist.user_id);
  setBusy(artist.id);
  setFollowing(current=>isFollowing?current.filter(x=>x!==artist.user_id):[...current,artist.user_id!]);
  const result=isFollowing
   ?await db.from("member_follows").delete().eq("follower_id",userId).eq("followed_id",artist.user_id)
   :await db.from("member_follows").insert({follower_id:userId,followed_id:artist.user_id});
  if(result.error){setFollowing(current=>isFollowing?[...current,artist.user_id!]:current.filter(x=>x!==artist.user_id));setNotice("That connection couldn't be updated. Please try again.");}
  setBusy("");
 }
 function toggleInterest(id:string){setInterested(current=>{const next=current.includes(id)?current.filter(x=>x!==id):[...current,id];localStorage.setItem("tmd:community-interests",JSON.stringify(next));return next;});}
 const followedArtists=artists.filter(x=>x.user_id&&following.includes(x.user_id));
 const upcoming=events.filter(x=>!x.event_date||new Date(x.event_date).getTime()>=Date.now()).slice(0,4);
 const nav:{id:Space;label:string;mark:string}[]=[{id:"home",label:"Community",mark:"⌂"},{id:"circles",label:"Artist circles",mark:"◉"},{id:"pulse",label:"The Pulse",mark:"⌁"},{id:"experiences",label:"Meet up",mark:"✦"}];
 return <main className="min-h-screen bg-black px-4 pb-32 pt-5 text-white sm:px-6">
  <div className="mx-auto max-w-6xl">
   <header className="flex items-end justify-between gap-4 border-b border-white/10 pb-5"><div><p className="text-[9px] font-black tracking-[.34em] text-red-300">THE MEMBERS DISTRICT</p><h1 className="mt-2 text-3xl font-black tracking-tight sm:text-5xl">THE DISTRICT<span className="text-red-400">.</span></h1><p className="mt-2 text-sm text-zinc-400">Your people. Your circles. Your place in TMD.</p></div><Link href="/profile" className="rounded-full border border-white/15 px-4 py-2.5 text-[10px] font-bold text-zinc-200">Your profile ↗</Link></header>
   <section className="relative mt-6 overflow-hidden rounded-[28px] border border-red-300/20 bg-[radial-gradient(ellipse_at_85%_0%,rgba(220,38,38,.2),transparent_45%),linear-gradient(120deg,#1c0c0c,#090909_72%)] p-6 sm:p-9">
    <p className="text-[9px] font-black tracking-[.3em] text-red-300">A KILLA KEN FOLK EXPERIENCE</p><h2 className="mt-3 max-w-3xl text-3xl font-black leading-[1.02] sm:text-5xl">DON'T JUST FOLLOW THE CULTURE.<br/><span className="text-red-300">BE PART OF IT.</span></h2><p className="mt-4 max-w-xl text-sm leading-6 text-zinc-300">Connect with the artists you ride with, keep up with the community, and find your next reason to link up.</p>
    <div className="mt-6 flex flex-wrap gap-2"><button onClick={()=>setSpace("circles")} className="rounded-full bg-white px-5 py-3 text-xs font-black text-black">Find your circles</button><button onClick={()=>setSpace("experiences")} className="rounded-full border border-white/25 px-5 py-3 text-xs font-bold text-white">See what's happening</button></div>
    <div className="mt-7 grid max-w-lg grid-cols-3 gap-3 border-t border-white/10 pt-5"><div><p className="text-2xl font-black">{artists.length}</p><p className="mt-1 text-[8px] font-black tracking-widest text-zinc-500">ARTISTS</p></div><div><p className="text-2xl font-black">{followedArtists.length}</p><p className="mt-1 text-[8px] font-black tracking-widest text-zinc-500">YOUR CIRCLES</p></div><div><p className="text-2xl font-black">{events.length}</p><p className="mt-1 text-[8px] font-black tracking-widest text-zinc-500">EXPERIENCES</p></div></div>
   </section>
   <nav aria-label="District community sections" className="mt-6 flex gap-2 overflow-x-auto border-b border-white/10 pb-3">{nav.map(x=><button key={x.id} onClick={()=>setSpace(x.id)} aria-pressed={space===x.id} className={"flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold "+(space===x.id?"bg-red-500 text-white":"border border-white/10 bg-white/[.04] text-zinc-300")}><span>{x.mark}</span>{x.label}</button>)}</nav>
   {notice&&<p role="status" className="mt-4 rounded-xl border border-white/10 bg-white/[.04] p-3 text-xs text-zinc-300">{notice}</p>}
   {loading&&<div className="mt-7 grid gap-3 sm:grid-cols-3"><div className="h-36 animate-pulse rounded-2xl bg-white/[.04]"/><div className="h-36 animate-pulse rounded-2xl bg-white/[.04]"/><div className="h-36 animate-pulse rounded-2xl bg-white/[.04]"/></div>}
   {!loading&&space==="home"&&<div className="mt-8 space-y-9">
    <section><div className="mb-4 flex items-end justify-between"><div><p className="text-[9px] font-black tracking-[.28em] text-red-300">YOUR CORNER OF TMD</p><h2 className="mt-1 text-2xl font-black">Your circles</h2></div><button onClick={()=>setSpace("circles")} className="text-[10px] font-bold text-red-200">Discover more ↗</button></div>
     {followedArtists.length?<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{followedArtists.slice(0,3).map(a=><CircleCard key={a.id} artist={a} following onToggle={()=>void toggleFollow(a)}/>)}</div>:<div className="rounded-2xl border border-dashed border-white/15 p-6"><p className="font-bold">Your District starts with a connection.</p><p className="mt-2 text-xs text-zinc-500">Follow an artist to build your own corner of TMD.</p><button onClick={()=>setSpace("circles")} className="mt-4 rounded-full bg-white px-4 py-2.5 text-[10px] font-black text-black">Explore artist circles</button></div>}
    </section>
    <section><div className="mb-4 flex items-end justify-between"><div><p className="text-[9px] font-black tracking-[.28em] text-red-300">HAPPENING ACROSS TMD</p><h2 className="mt-1 text-2xl font-black">Community moments</h2></div><button onClick={()=>setSpace("pulse")} className="text-[10px] font-bold text-red-200">Open The Pulse ↗</button></div>
     <div className="grid gap-3 sm:grid-cols-2">{posts.slice(0,2).map(p=><MomentCard key={p.id} post={p} />)}{!posts.length&&<p className="rounded-2xl border border-white/10 p-5 text-xs text-zinc-500">New artist moments will appear here as the community grows.</p>}</div>
    </section>
    <section className="rounded-2xl border border-white/10 bg-[#0c0c0c] p-5 sm:p-6"><p className="text-[9px] font-black tracking-[.28em] text-red-300">LET'S GET TOGETHER</p><h2 className="mt-2 text-xl font-black">What's next in the District?</h2><p className="mt-2 text-xs leading-5 text-zinc-400">Shows, pop-ups and listening sessions bring the online community into real life.</p><button onClick={()=>setSpace("experiences")} className="mt-4 rounded-full border border-white/20 px-4 py-2.5 text-[10px] font-bold">Explore experiences ↗</button></section>
   </div>}
   {!loading&&space==="circles"&&<section className="mt-8"><div className="mb-5"><p className="text-[9px] font-black tracking-[.28em] text-red-300">FIND YOUR PEOPLE</p><h2 className="mt-1 text-2xl font-black">Artist circles</h2><p className="mt-2 text-xs text-zinc-500">Follow the artists you want to keep close. Your circles live here.</p></div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{artists.map(a=><CircleCard key={a.id} artist={a} following={Boolean(a.user_id&&following.includes(a.user_id))} onToggle={()=>void toggleFollow(a)}/>)}</div>{!artists.length&&<Empty text="The first artist circles are on the way."/>}</section>}
   {!loading&&space==="pulse"&&<section className="mt-8"><div className="mb-5"><p className="text-[9px] font-black tracking-[.28em] text-red-300">COMMUNITY ACTIVITY</p><h2 className="mt-1 text-2xl font-black">The Pulse</h2><p className="mt-2 text-xs text-zinc-500">A window into what approved TMD artists are sharing. For conversations, open the original post.</p></div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{posts.map(p=><MomentCard key={p.id} post={p}/>)}</div>{!posts.length&&<Empty text="The next community moment starts here."/>}</section>}
   {!loading&&space==="experiences"&&<section className="mt-8"><div className="mb-5"><p className="text-[9px] font-black tracking-[.28em] text-red-300">OFF THE SCREEN</p><h2 className="mt-1 text-2xl font-black">Meet up in real life</h2><p className="mt-2 text-xs text-zinc-500">Find shows, listening parties and community gatherings.</p></div><div className="grid gap-3 sm:grid-cols-2">{events.map(e=><article key={e.id} className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-5"><p className="text-[9px] font-black tracking-widest text-red-200">TMD EXPERIENCE</p><h3 className="mt-3 text-lg font-black">{e.title}</h3><p className="mt-2 text-xs leading-5 text-zinc-400">{e.description}</p><p className="mt-4 text-[10px] text-zinc-300">{e.event_date?new Date(e.event_date).toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}):"Date to be announced"}{e.location?" · "+e.location:""}</p><button onClick={()=>toggleInterest(e.id)} aria-pressed={interested.includes(e.id)} className={"mt-4 rounded-full px-4 py-2.5 text-[10px] font-bold "+(interested.includes(e.id)?"bg-red-500/15 text-red-200":"border border-white/15 text-white")}>{interested.includes(e.id)?"Interested ✓":"I'm interested"}</button></article>)}</div>{!events.length&&<Empty text="The next District link-up is being planned."/>}</section>}
   <footer className="mt-12 flex items-center justify-between gap-3 border-t border-white/10 pt-5"><p className="text-[9px] font-black tracking-[.25em] text-zinc-600">A KILLA KEN FOLK EXPERIENCE</p><Link href="/explore" className="text-[10px] font-bold text-red-200">Discover more of TMD ↗</Link></footer>
  </div>
 </main>;
}
function CircleCard({artist,following,onToggle}:{artist:Artist;following:boolean;onToggle:()=>void}){
 return <article className="overflow-hidden rounded-[22px] border border-white/10 bg-[#0d0d0d]"><div className="relative h-28 bg-[radial-gradient(ellipse_at_70%_15%,rgba(220,38,38,.2),transparent_55%),#151010]">{artist.cover_url&&<img src={artist.cover_url} alt="" className="h-full w-full object-cover"/>}<div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent"/></div><div className="relative px-4 pb-4"><div className="-mt-8 h-16 w-16 overflow-hidden rounded-[12px] border-4 border-[#0d0d0d] bg-zinc-900">{artist.avatar_url?<img src={artist.avatar_url} alt="" className="h-full w-full object-cover"/>:<span className="flex h-full items-center justify-center text-xl font-black">{artist.stage_name.slice(0,1)}</span>}</div><div className="mt-3 flex items-center gap-1"><h3 className="text-lg font-black">{artist.stage_name}</h3><VerifiedBadge className="h-4 w-4" label="TMD verified artist"/></div><p className="mt-1 line-clamp-2 min-h-9 text-xs text-zinc-400">{artist.bio||"Artist in The Members District."}</p><div className="mt-4 flex gap-2"><Link href={artist.id==="wayne35-featured"?"/wayne35":"/artists/"+artist.id} className="rounded-full bg-white px-4 py-2.5 text-[10px] font-black text-black">Visit profile</Link><button onClick={onToggle} className={"rounded-full px-4 py-2.5 text-[10px] font-bold "+(following?"border border-red-300/30 text-red-200":"border border-white/15 text-white")}>{following?"Following ✓":"Follow"}</button></div></div></article>;
}
function MomentCard({post}:{post:Post}){
 return <article className="overflow-hidden rounded-2xl border border-white/10 bg-[#0d0d0d]"><div className="flex items-center gap-3 p-3"><span className="h-9 w-9 overflow-hidden rounded-[10px] border border-white/10 bg-zinc-800">{post.avatar_url?<img src={post.avatar_url} alt="" className="h-full w-full object-cover"/>:<span className="flex h-full items-center justify-center text-xs font-black">{post.artist_name.slice(0,1)}</span>}</span><div className="min-w-0 flex-1"><p className="flex items-center gap-1 text-xs font-black">{post.artist_name}<VerifiedBadge className="h-3.5 w-3.5" label="TMD verified artist"/></p><p className="text-[9px] text-zinc-500">{new Date(post.created_at).toLocaleDateString(undefined,{month:"short",day:"numeric"})}</p></div></div>{post.media_url&&(post.media_type==="video"?<TMDFeedVideo src={post.media_url} className="max-h-64 w-full object-contain"/>:<img src={post.media_url} alt={post.body||"Artist post"} className="max-h-64 w-full object-cover"/>)}{post.body&&<p className="px-4 py-3 text-xs leading-5 text-zinc-300">{post.body}</p>}<div className="border-t border-white/10 px-4 py-3"><Link href={"/artists/"+post.artist_id} className="text-[10px] font-bold text-red-200">Open artist & conversation ↗</Link></div></article>;
}
function Empty({text}:{text:string}){return <div className="rounded-2xl border border-dashed border-white/15 px-6 py-10 text-center text-xs text-zinc-500">{text}</div>}
