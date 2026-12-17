"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type ProfilePost = { id: string; author_id: string; body: string; media_url: string | null; category: string; created_at: string };

export default function MemberProfilePage() {
  const dbRef = useRef<ReturnType<typeof createClient> | null>(null);
  const getDb = useCallback(() => { if (!dbRef.current) dbRef.current = createClient(); return dbRef.current; }, []);
  const [userId,setUserId]=useState<string|null>(null);
  const [email,setEmail]=useState("");
  const [displayName,setDisplayName]=useState("");
  const [username,setUsername]=useState("");
  const [bio,setBio]=useState("");
  const [posts,setPosts]=useState<ProfilePost[]>([]);
  const [draft,setDraft]=useState("");
  const [category,setCategory]=useState("Community");
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [posting,setPosting]=useState(false);
  const [notice,setNotice]=useState("");

  const loadProfile = useCallback(async () => {
    try {
      const db=getDb();
      if(!db){setNotice("Supabase is not connected to this deployment yet.");return;}
      const {data:{user}}=await db.auth.getUser();
      if(!user){window.location.href="/join";return;}
      setUserId(user.id);setEmail(user.email||"");
      const [{data,error},{data:postRows}] = await Promise.all([
        db.from("member_profiles").select("display_name,username,bio").eq("user_id",user.id).maybeSingle(),
        db.from("posts").select("id,author_id,body,media_url,category,created_at").eq("author_id",user.id).eq("status","published").order("created_at",{ascending:false}).limit(50)
      ]);
      if(error) throw error;
      setDisplayName(data?.display_name||"District Member");setUsername(data?.username||"");setBio(data?.bio||"");setPosts(postRows||[]);
    } catch { setNotice("Your profile couldn't load. Check the Supabase connection and social-feed migration."); }
    finally { setLoading(false); }
  },[getDb]);

  useEffect(()=>{loadProfile();},[loadProfile]);

  async function save(){
    if(!userId)return;setSaving(true);setNotice("");
    const db=getDb();if(!db){setNotice("Connect Supabase before saving your profile.");setSaving(false);return;}
    const {error}=await db.from("member_profiles").update({display_name:displayName.trim(),username:username.trim().toLowerCase(),bio:bio.trim()}).eq("user_id",userId);
    setNotice(error?error.message:"Profile updated.");setSaving(false);
  }

  async function publishStatus(){
    const body=draft.trim();if(!body||!userId||posting)return;
    const db=getDb();if(!db){setNotice("Connect Supabase before publishing.");return;}
    setPosting(true);setNotice("");
    const {error}=await db.from("posts").insert({author_id:userId,body,status:"published",category});
    if(error)setNotice("Your update wasn't published. "+error.message);
    else{setDraft("");await loadProfile();}
    setPosting(false);
  }

  async function signOut(){const db=getDb();if(db)await db.auth.signOut();window.location.href="/";}

  return <main className="tmd-app-shell min-h-screen px-4 py-8 text-white"><div className="mx-auto max-w-2xl">
    <div className="flex items-center justify-between"><Link href="/" className="text-sm text-zinc-400">← Back to Home</Link><Link href="/explore" className="text-xs font-bold text-sky-300">Explore members →</Link></div>
    <section className="mt-6 overflow-hidden rounded-3xl border border-sky-400/20 bg-[#091321]/95 shadow-[0_18px_60px_rgba(0,0,0,.35)]">
      <div className="h-28 bg-gradient-to-r from-[#06101d] via-[#102b4b] to-[#07101d]"/>
      <div className="px-6 pb-6"><div className="-mt-10 flex h-20 w-20 items-center justify-center rounded-full border-4 border-[#091321] bg-sky-400 text-2xl font-black text-slate-950">{(displayName||"M").slice(0,1).toUpperCase()}</div>
      <p className="mt-4 text-[10px] font-bold tracking-[.3em] text-sky-300">YOUR DISTRICT PROFILE</p><h1 className="mt-1 text-3xl font-black">{displayName||"Member profile"}</h1><p className="mt-1 text-sm text-zinc-400">@{username||"member"} · {posts.length} posts</p>
      {bio&&<p className="mt-3 max-w-xl whitespace-pre-wrap text-sm leading-6 text-zinc-300">{bio}</p>}
      </div>
    </section>

    {loading?<p className="py-10 text-center text-sm text-zinc-500">Loading your profile…</p>:<>
      <section className="mt-5 rounded-2xl border border-sky-400/20 bg-[#091321]/90 p-5">
        <p className="text-sm font-black">How you feeling?</p><p className="mt-1 text-xs text-zinc-500">Let the District know what you're working on, making, watching, or thinking about.</p>
        <textarea value={draft} onChange={e=>setDraft(e.target.value)} maxLength={2000} rows={4} placeholder="Tell the District what’s on your mind…" className="mt-4 w-full resize-y rounded-xl border border-white/10 bg-black/30 p-4 text-sm text-white outline-none focus:border-sky-400/60"/>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><select value={category} onChange={e=>setCategory(e.target.value)} className="rounded-full border border-white/10 bg-[#07101d] px-3 py-2 text-xs text-zinc-200">{["Community","Music","Art","Sports","Fashion","Crafts","Gaming","Business","Events"].map(x=><option key={x}>{x}</option>)}</select><button onClick={publishStatus} disabled={posting||!draft.trim()} className="rounded-full bg-sky-400 px-5 py-2.5 text-xs font-black text-slate-950 disabled:opacity-40">{posting?"Posting…":"Publish update"}</button></div>
      </section>

      <section className="mt-6"><div className="mb-3 flex items-center justify-between"><h2 className="text-xl font-black">Your posts</h2><span className="text-xs text-zinc-500">Newest first</span></div>
      {posts.length===0?<div className="rounded-2xl border border-dashed border-sky-400/25 p-8 text-center"><p className="font-bold">Your page starts here.</p><p className="mt-2 text-sm text-zinc-400">Share your first status or post and it can appear in the community feed.</p></div>:<div className="space-y-3">{posts.map(post=><article key={post.id} className="rounded-2xl border border-sky-400/15 bg-[#091321]/90 p-5"><div className="flex items-center justify-between"><span className="rounded-full bg-sky-400/10 px-3 py-1 text-[10px] font-bold text-sky-200">{post.category||"Community"}</span><time className="text-[10px] text-zinc-500">{new Date(post.created_at).toLocaleString()}</time></div><p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7 text-zinc-100">{post.body}</p>{post.media_url&&(/\.(mp4|webm|mov)(\?|$)/i.test(post.media_url)?<video src={post.media_url} controls playsInline className="mt-4 max-h-[520px] w-full rounded-xl object-contain"/>:<img src={post.media_url} alt="Post media" className="mt-4 max-h-[520px] w-full rounded-xl object-contain"/>)}</article>)}</div>}
      </section>
      <section className="mt-7 rounded-2xl border border-white/10 bg-[#091321]/80 p-5"><p className="text-[10px] font-bold tracking-[.3em] text-sky-300">EDIT YOUR PROFILE</p><p className="mt-2 text-xs text-zinc-500">{email}</p><div className="mt-4 space-y-3"><label className="block text-xs text-zinc-300">Display name<input value={displayName} onChange={e=>setDisplayName(e.target.value)} maxLength={60} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm"/></label><label className="block text-xs text-zinc-300">Username<input value={username} onChange={e=>setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g,""))} minLength={3} maxLength={24} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm"/></label><label className="block text-xs text-zinc-300">About you<textarea value={bio} onChange={e=>setBio(e.target.value)} maxLength={280} rows={3} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm"/></label><button onClick={save} disabled={saving} className="rounded-full bg-sky-400 px-5 py-3 text-xs font-black text-slate-950 disabled:opacity-50">{saving?"Saving…":"Save profile"}</button></div>
      <button onClick={signOut} className="mt-6 border-t border-white/10 pt-5 text-xs text-zinc-400">Sign out</button></section>
    </>}
    {notice&&<p role="status" className="mt-4 rounded-xl border border-sky-300/20 bg-sky-400/10 p-3 text-xs text-sky-100">{notice}</p>}
  </div></main>;
}
