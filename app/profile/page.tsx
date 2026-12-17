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
  const [avatarUrl,setAvatarUrl]=useState<string|null>(null);
  const [bio,setBio]=useState("");
  const [posts,setPosts]=useState<ProfilePost[]>([]);
  const [followers,setFollowers]=useState(0);
  const [followingCount,setFollowingCount]=useState(0);
  const [draft,setDraft]=useState("");
  const [category,setCategory]=useState("Community");
  const [activeTab,setActiveTab]=useState<"posts"|"media">("posts");
  const [menuOpen,setMenuOpen]=useState(false);
  const [editOpen,setEditOpen]=useState(false);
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
      const [{data,error},{data:postRows},{count:followerTotal},{count:followingTotal}] = await Promise.all([
        db.from("member_profiles").select("display_name,username,bio,avatar_url").eq("user_id",user.id).maybeSingle(),
        db.from("posts").select("id,author_id,body,media_url,category,created_at").eq("author_id",user.id).eq("status","published").order("created_at",{ascending:false}).limit(50),
        db.from("member_follows").select("follower_id",{count:"exact",head:true}).eq("followed_id",user.id),
        db.from("member_follows").select("followed_id",{count:"exact",head:true}).eq("follower_id",user.id)
      ]);
      if(error) throw error;
      setDisplayName(data?.display_name||"District Member");setUsername(data?.username||"");setBio(data?.bio||"");setAvatarUrl(data?.avatar_url||null);
      setPosts(postRows||[]);setFollowers(followerTotal||0);setFollowingCount(followingTotal||0);
    } catch { setNotice("Your profile couldn't load. Check the Supabase connection and social-feed migration."); }
    finally { setLoading(false); }
  },[getDb]);

  useEffect(()=>{loadProfile();},[loadProfile]);

  async function save(){
    if(!userId)return;setSaving(true);setNotice("");
    const db=getDb();if(!db){setNotice("Connect Supabase before saving your profile.");setSaving(false);return;}
    const {error}=await db.from("member_profiles").update({display_name:displayName.trim(),username:username.trim().toLowerCase(),bio:bio.trim()}).eq("user_id",userId);
    setNotice(error?error.message:"Profile updated.");setSaving(false);
    if(!error)setEditOpen(false);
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

  const visiblePosts=activeTab==="media"?posts.filter(post=>!!post.media_url):posts;

  return <main className="tmd-app-shell min-h-screen px-4 pb-10 pt-5 text-white"><div className="mx-auto max-w-2xl">
    <header className="flex items-center justify-between">
      <Link href="/" className="flex items-center gap-2 text-sm font-bold tracking-wide text-zinc-300"><span className="text-sky-300">TMD</span><span className="text-zinc-600">/</span> Profile</Link>
      <div className="relative">
        <button onClick={()=>setMenuOpen(v=>!v)} aria-label="Profile menu" aria-expanded={menuOpen} className="flex h-10 w-10 items-center justify-center rounded-full border border-sky-300/25 bg-slate-900/80 text-xl text-sky-100 shadow-[0_0_20px_rgba(22,140,255,.12)]">···</button>
        {menuOpen&&<div className="absolute right-0 z-30 mt-2 w-52 overflow-hidden rounded-2xl border border-sky-300/25 bg-[#081321] p-1 shadow-2xl">
          <button onClick={()=>{setEditOpen(true);setMenuOpen(false);}} className="block w-full rounded-xl px-4 py-3 text-left text-sm text-white hover:bg-sky-400/10">Edit profile</button>
          <Link href={username?"/member/"+encodeURIComponent(username):"/profile"} className="block rounded-xl px-4 py-3 text-sm text-white hover:bg-sky-400/10">View public profile</Link>
          <Link href="/settings" className="block rounded-xl px-4 py-3 text-sm text-white hover:bg-sky-400/10">Settings</Link>
          <button onClick={signOut} className="block w-full rounded-xl px-4 py-3 text-left text-sm text-rose-300 hover:bg-rose-400/10">Sign out</button>
        </div>}
      </div>
    </header>

    {loading?<p className="py-16 text-center text-sm text-zinc-500">Loading your District profile…</p>:<>
      <section className="relative mt-5 overflow-hidden rounded-[28px] border border-sky-300/20 bg-[#081321]/90 shadow-[0_18px_65px_rgba(0,0,0,.38)]">
        <div className="relative h-36 overflow-hidden bg-[radial-gradient(ellipse_at_75%_10%,rgba(0,195,255,.30),transparent_38%),radial-gradient(ellipse_at_20%_80%,rgba(0,105,255,.30),transparent_42%),linear-gradient(120deg,#050b15,#102b4b_55%,#050b15)]">
          <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#081321] to-transparent"/>
          <span className="absolute right-5 top-4 rounded-full border border-sky-200/20 bg-black/30 px-3 py-1 text-[9px] font-black tracking-[.25em] text-sky-100">THE MEMBERS DISTRICT</span>
        </div>
        <div className="relative px-5 pb-6 sm:px-7">
          <div className="-mt-12 flex items-end justify-between gap-3">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-[28px] border-4 border-[#081321] bg-gradient-to-br from-sky-300 to-blue-700 text-3xl font-black text-[#03101d] shadow-[0_0_28px_rgba(22,140,255,.25)]">
              {avatarUrl?<img src={avatarUrl} alt="" className="h-full w-full object-cover"/>:(displayName||"M").slice(0,1).toUpperCase()}
            </div>
            <Link href="/create" className="mb-1 rounded-full border border-sky-300/35 bg-sky-400/10 px-4 py-2.5 text-xs font-bold text-sky-100">＋ Create post</Link>
          </div>
          <div className="mt-4">
            <p className="text-[9px] font-black tracking-[.32em] text-sky-300">DISTRICT MEMBER</p>
            <h1 className="mt-1 text-3xl font-black tracking-tight text-white">{displayName||"Member profile"}</h1>
            <p className="mt-1 text-sm text-slate-400">@{username||"member"}</p>
            {bio?<p className="mt-4 max-w-xl whitespace-pre-wrap text-sm leading-6 text-slate-200">{bio}</p>:<p className="mt-4 text-sm text-slate-500">Your story belongs here. Add a bio to introduce yourself to the District.</p>}
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-sky-200/10 pt-5">
            <div><strong className="text-lg font-black text-white">{posts.length}</strong><span className="ml-2 text-xs text-slate-400">posts</span></div>
            <div><strong className="text-lg font-black text-white">{followers}</strong><span className="ml-2 text-xs text-slate-400">followers</span></div>
            <div><strong className="text-lg font-black text-white">{followingCount}</strong><span className="ml-2 text-xs text-slate-400">following</span></div>
          </div>
        </div>
      </section>

      <section className="mt-5 rounded-[24px] border border-sky-300/20 bg-[linear-gradient(145deg,rgba(10,24,43,.96),rgba(5,10,19,.96))] p-5 shadow-[0_12px_45px_rgba(0,0,0,.25)]">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-400/15 text-lg text-sky-200">✦</div>
          <div><p className="text-sm font-black text-white">What's happening?</p><p className="mt-0.5 text-xs text-slate-400">Share something with your District.</p></div>
        </div>
        <textarea value={draft} onChange={e=>setDraft(e.target.value)} maxLength={2000} rows={3} placeholder="What are you thinking about today?" className="mt-4 w-full resize-y rounded-2xl border border-sky-200/10 bg-[#030914] p-4 text-sm text-white outline-none placeholder:text-slate-600 focus:border-sky-300/50"/>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <select value={category} onChange={e=>setCategory(e.target.value)} className="rounded-full border border-sky-200/15 bg-[#07101d] px-3 py-2.5 text-xs text-slate-200">{["Community","Music","Art","Sports","Fashion","Crafts","Gaming","Business","Events"].map(x=><option key={x}>{x}</option>)}</select>
          <button onClick={publishStatus} disabled={posting||!draft.trim()} className="rounded-full border border-sky-200/40 bg-gradient-to-r from-sky-400 to-blue-600 px-5 py-2.5 text-xs font-black text-[#03101d] shadow-[0_0_22px_rgba(22,140,255,.24)] disabled:opacity-40">{posting?"Publishing…":"Share update  ↗"}</button>
        </div>
      </section>

      <section className="mt-7">
        <div className="flex items-end justify-between">
          <div><p className="text-[9px] font-black tracking-[.3em] text-sky-300">YOUR ACTIVITY</p><h2 className="mt-1 text-2xl font-black">Your posts</h2></div>
          <span className="pb-1 text-[10px] text-slate-500">Newest first</span>
        </div>
        <div className="mt-4 grid grid-cols-2 rounded-2xl border border-sky-300/15 bg-[#07101d] p-1">
          <button onClick={()=>setActiveTab("posts")} className={"rounded-xl py-3 text-xs font-bold transition "+(activeTab==="posts"?"bg-sky-400/15 text-sky-200 shadow-[inset_0_0_0_1px_rgba(54,168,255,.24)]":"text-slate-500")}>All posts</button>
          <button onClick={()=>setActiveTab("media")} className={"rounded-xl py-3 text-xs font-bold transition "+(activeTab==="media"?"bg-sky-400/15 text-sky-200 shadow-[inset_0_0_0_1px_rgba(54,168,255,.24)]":"text-slate-500")}>Media</button>
        </div>
        {visiblePosts.length===0?<div className="mt-3 rounded-[24px] border border-dashed border-sky-300/25 bg-[#07101d]/65 px-6 py-10 text-center"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-300/20 bg-sky-400/10 text-2xl text-sky-200">{activeTab==="media"?"▧":"✦"}</div><p className="mt-4 font-bold text-white">{activeTab==="media"?"No media shared yet":"Your page starts here"}</p><p className="mx-auto mt-2 max-w-xs text-xs leading-5 text-slate-400">{activeTab==="media"?"Photos and videos you publish will collect here.":"Share your first update and start building your presence in the District."}</p></div>:<div className="mt-3 space-y-3">{visiblePosts.map(post=><article key={post.id} className="overflow-hidden rounded-[22px] border border-sky-300/15 bg-[#081321]/90 p-5 shadow-[0_10px_35px_rgba(0,0,0,.2)]"><div className="flex items-center justify-between gap-3"><span className="rounded-full border border-sky-300/15 bg-sky-400/10 px-3 py-1 text-[10px] font-bold text-sky-200">{post.category||"Community"}</span><time className="text-[10px] text-slate-500">{new Date(post.created_at).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})}</time></div><p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7 text-slate-100">{post.body}</p>{post.media_url&&(/\.(mp4|webm|mov)(\?|$)/i.test(post.media_url)?<video src={post.media_url} controls playsInline className="mt-4 max-h-[520px] w-full rounded-xl object-contain"/>:<img src={post.media_url} alt="Post media" className="mt-4 max-h-[520px] w-full rounded-xl object-contain"/>)}</article>)}</div>}
      </section>

      {editOpen&&<div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm sm:items-center" onClick={e=>{if(e.target===e.currentTarget)setEditOpen(false);}}>
        <section role="dialog" aria-modal="true" aria-labelledby="edit-profile-title" className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-[28px] border border-sky-300/25 bg-[#081321] p-6 shadow-[0_0_55px_rgba(0,119,255,.2)]">
          <div className="flex items-center justify-between"><div><p className="text-[9px] font-black tracking-[.3em] text-sky-300">MAKE IT YOURS</p><h2 id="edit-profile-title" className="mt-1 text-2xl font-black">Edit profile</h2></div><button onClick={()=>setEditOpen(false)} aria-label="Close edit profile" className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-xl text-slate-300">×</button></div>
          <p className="mt-3 text-xs text-slate-500">{email}</p>
          <div className="mt-5 space-y-4">
            <label className="block text-xs font-semibold text-slate-300">Display name<input value={displayName} onChange={e=>setDisplayName(e.target.value)} maxLength={60} className="mt-2 w-full rounded-xl border border-sky-200/15 bg-[#030914] px-4 py-3 text-sm"/></label>
            <label className="block text-xs font-semibold text-slate-300">Username<input value={username} onChange={e=>setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g,""))} minLength={3} maxLength={24} className="mt-2 w-full rounded-xl border border-sky-200/15 bg-[#030914] px-4 py-3 text-sm"/></label>
            <label className="block text-xs font-semibold text-slate-300">Bio<textarea value={bio} onChange={e=>setBio(e.target.value)} maxLength={280} rows={4} placeholder="A little about you…" className="mt-2 w-full rounded-xl border border-sky-200/15 bg-[#030914] px-4 py-3 text-sm"/></label>
          </div>
          <div className="mt-6 flex gap-3"><button onClick={()=>setEditOpen(false)} className="flex-1 rounded-full border border-white/15 px-4 py-3 text-xs font-bold text-slate-300">Cancel</button><button onClick={save} disabled={saving||username.trim().length<3||!displayName.trim()} className="flex-1 rounded-full bg-gradient-to-r from-sky-400 to-blue-600 px-4 py-3 text-xs font-black text-[#03101d] disabled:opacity-40">{saving?"Saving…":"Save changes"}</button></div>
        </section>
      </div>}
    </>}
    {notice&&<p role="status" className="mt-4 rounded-xl border border-sky-300/20 bg-sky-400/10 p-3 text-xs text-sky-100">{notice}</p>}
  </div></main>;
}
