"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Profile = { user_id: string; username: string | null; display_name: string; avatar_url: string | null; bio: string | null };
type Post = { id: string; body: string; media_url: string | null; category: string; created_at: string };

export default function PublicMemberPage() {
  const params=useParams<{username:string}>();
  const username=decodeURIComponent(params.username||"").replace(/^@/,"");
  const dbRef=useRef<ReturnType<typeof createClient>|null>(null);
  const getDb=useCallback(()=>{if(!dbRef.current)dbRef.current=createClient();return dbRef.current;},[]);
  const [profile,setProfile]=useState<Profile|null>(null);
  const [posts,setPosts]=useState<Post[]>([]);
  const [userId,setUserId]=useState<string|null>(null);
  const [following,setFollowing]=useState(false);
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [notice,setNotice]=useState("");

  const load=useCallback(async()=>{
    try{
      const db=getDb();if(!db){setNotice("TMD is waiting for its Supabase connection.");return;}
      const [{data:{user}},{data:member,error}] = await Promise.all([db.auth.getUser(),db.from("member_profiles").select("user_id,username,display_name,avatar_url,bio").eq("username",username).maybeSingle()]);
      setUserId(user?.id||null);
      if(error)throw error;
      if(!member){setProfile(null);return;}
      setProfile(member);
      const [{data:rows},{data:followRow}] = await Promise.all([
        db.from("posts").select("id,body,media_url,category,created_at").eq("author_id",member.user_id).eq("status","published").order("created_at",{ascending:false}).limit(50),
        user&&user.id!==member.user_id?db.from("member_follows").select("follower_id").eq("follower_id",user.id).eq("followed_id",member.user_id).maybeSingle():Promise.resolve({data:null})
      ]);
      setPosts(rows||[]);setFollowing(!!followRow);
    }catch{setNotice("This member page couldn't load. Check the Supabase connection and social migration.");}
    finally{setLoading(false);}
  },[getDb,username]);

  useEffect(()=>{load();},[load]);

  async function toggleFollow(){
    const db=getDb();if(!db||!profile)return;
    if(!userId){window.location.href="/join";return;}
    if(userId===profile.user_id)return;
    setBusy(true);
    const result=following
      ?await db.from("member_follows").delete().eq("follower_id",userId).eq("followed_id",profile.user_id)
      :await db.from("member_follows").insert({follower_id:userId,followed_id:profile.user_id});
    if(result.error)setNotice("Couldn't update your follow. Please try again.");
    else setFollowing(!following);
    setBusy(false);
  }

  return <main className="tmd-app-shell min-h-screen px-4 py-8 text-white"><div className="mx-auto max-w-2xl">
    <Link href="/" className="text-sm text-zinc-400">← Back to For You</Link>
    {loading?<p className="py-16 text-center text-sm text-zinc-500">Loading member page…</p>:!profile?<div className="mt-8 rounded-2xl border border-white/10 p-8 text-center"><h1 className="text-2xl font-black">Member not found</h1><p className="mt-2 text-sm text-zinc-400">That District profile may not exist or may have changed its username.</p></div>:<>
      <section className="mt-6 overflow-hidden rounded-3xl border border-sky-400/20 bg-[#091321]/95">
        <div className="h-32 bg-gradient-to-r from-[#06101d] via-[#123b63] to-[#07101d]"/>
        <div className="px-6 pb-6"><div className="-mt-11 flex h-22 w-22 items-center justify-center overflow-hidden rounded-full border-4 border-[#091321] bg-sky-400 text-2xl font-black text-slate-950">{profile.avatar_url?<img src={profile.avatar_url} alt="" className="h-full w-full object-cover"/>:profile.display_name.slice(0,1).toUpperCase()}</div>
          <div className="mt-4 flex items-start justify-between gap-3"><div><h1 className="text-3xl font-black">{profile.display_name}</h1><p className="mt-1 text-sm text-zinc-400">@{profile.username}</p></div>{userId!==profile.user_id&&<button onClick={toggleFollow} disabled={busy} className="rounded-full bg-sky-400 px-5 py-2.5 text-xs font-black text-slate-950 disabled:opacity-50">{busy?"…":following?"Following":"Follow"}</button>}</div>
          {profile.bio&&<p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-zinc-300">{profile.bio}</p>}
          <p className="mt-4 text-xs text-zinc-500">{posts.length} posts</p>
        </div>
      </section>
      <section className="mt-6"><h2 className="mb-3 text-xl font-black">Posts & updates</h2>{posts.length===0?<div className="rounded-2xl border border-dashed border-sky-400/25 p-8 text-center text-sm text-zinc-400">No posts yet. Check back when this member shares something.</div>:<div className="space-y-3">{posts.map(post=><article key={post.id} className="rounded-2xl border border-sky-400/15 bg-[#091321]/90 p-5"><div className="flex items-center justify-between gap-3"><span className="rounded-full bg-sky-400/10 px-3 py-1 text-[10px] font-bold text-sky-200">{post.category||"Community"}</span><time className="text-[10px] text-zinc-500">{new Date(post.created_at).toLocaleString()}</time></div><p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7">{post.body}</p>{post.media_url&&(/\.(mp4|webm|mov)(\?|$)/i.test(post.media_url)?<video src={post.media_url} controls playsInline className="mt-4 max-h-[520px] w-full rounded-xl object-contain"/>:<img src={post.media_url} alt="Post media" className="mt-4 max-h-[520px] w-full rounded-xl object-contain"/>)}</article>)}</div>}</section>
    </>}
    {notice&&<p role="status" className="mt-4 rounded-xl border border-sky-300/20 bg-sky-400/10 p-3 text-xs text-sky-100">{notice}</p>}
  </div></main>;
}
