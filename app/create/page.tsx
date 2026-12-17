"use client";
import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

const categories=["Music","Art","Sports","Fashion","Crafts","Gaming","Business","Events","Community"];
export default function CreatePage(){
 const [body,setBody]=useState(""); const [category,setCategory]=useState("Music"); const [mediaUrl,setMediaUrl]=useState(""); const [busy,setBusy]=useState(false); const [notice,setNotice]=useState("");
 async function publish(){
  if(!body.trim()){setNotice("Add something to your post first.");return;}
  setBusy(true);setNotice("");
  try{
   const db = createClient();
   if (db === null) {
    setNotice("TMD is not connected to Supabase yet.");
    return;
   }
   const { data: { user } } = await db.auth.getUser();
   if(!user){window.location.href="/join";return;}
   const {error}=await db.from("posts").insert({author_id:user.id,body:body.trim(),media_url:mediaUrl.trim()||null,category,status:"published"});
   if(error) throw error;
   window.location.href="/";
  }catch(e){setNotice(e instanceof Error?e.message:"Your post could not be published. Please try again.");}
  finally{setBusy(false);}
 }
 return <main className="min-h-screen px-4 pb-32 pt-8 text-white"><div className="mx-auto max-w-xl">
  <Link href="/" className="text-sm text-sky-300">← Back to For You</Link>
  <p className="mt-8 text-[10px] font-black tracking-[.3em] text-sky-300">MAKE SOMETHING HAPPEN</p><h1 className="mt-2 text-4xl font-black">How you feeling?</h1><p className="mt-2 text-sm text-zinc-400">Share your work, your moment, or something the community should see.</p>
  <section className="mt-8 rounded-3xl border border-sky-400/20 bg-[#091321]/90 p-5">
   <label className="text-xs font-bold text-zinc-300">What’s on your mind?</label>
   <textarea value={body} onChange={e=>setBody(e.target.value)} maxLength={3000} rows={7} placeholder="Tell the District how you’re feeling…" className="mt-3 w-full resize-y rounded-2xl border border-white/10 bg-black/30 p-4 text-sm leading-6 outline-none focus:border-sky-400/60"/>
   <label className="mt-5 block text-xs font-bold text-zinc-300">Category</label><div className="mt-3 flex flex-wrap gap-2">{categories.map(item=><button key={item} onClick={()=>setCategory(item)} className={category===item?"rounded-full bg-sky-500 px-3 py-2 text-xs font-bold text-white":"rounded-full border border-white/10 px-3 py-2 text-xs text-zinc-400"}>{item}</button>)}</div>
   <label className="mt-5 block text-xs font-bold text-zinc-300">Photo or video link <span className="font-normal text-zinc-500">(optional)</span></label><input value={mediaUrl} onChange={e=>setMediaUrl(e.target.value)} placeholder="Paste a public image or video URL" className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none focus:border-sky-400/60"/>
   <div className="mt-5 flex items-center justify-between"><span className="text-[10px] text-zinc-500">{body.length}/3000</span><button onClick={publish} disabled={busy||!body.trim()} className="rounded-full bg-gradient-to-r from-sky-400 to-blue-600 px-6 py-3 text-xs font-black text-white shadow-[0_0_24px_rgba(22,140,255,.25)] disabled:opacity-40">{busy?"Publishing…":"Publish to the District"}</button></div>
   {notice&&<p role="status" className="mt-4 rounded-xl border border-sky-300/20 bg-sky-400/10 p-3 text-xs text-sky-100">{notice}</p>}
  </section></div></main>;
}