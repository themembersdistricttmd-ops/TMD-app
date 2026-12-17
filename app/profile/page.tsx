"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function MemberProfilePage() {
  const [userId,setUserId]=useState<string|null>(null);
  const [email,setEmail]=useState("");
  const [displayName,setDisplayName]=useState("");
  const [username,setUsername]=useState("");
  const [bio,setBio]=useState("");
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [notice,setNotice]=useState("");
  useEffect(()=>{(async()=>{try{const db=createClient();if(!db){setNotice("Supabase is not connected to this deployment yet. Member sign-in will be available once its public URL and key are configured.");return;}const {data:{user}}=await db.auth.getUser();if(!user){window.location.href="/join";return;}setUserId(user.id);setEmail(user.email||"");const {data}=await db.from("member_profiles").select("display_name,username,bio").eq("user_id",user.id).maybeSingle();setDisplayName(data?.display_name||"District Member");setUsername(data?.username||"");setBio(data?.bio||"");}catch{setNotice("Your member profile could not load. Check that the TMD social migration has been applied.");}finally{setLoading(false);}})();},[]);
  async function save(){if(!userId)return;setSaving(true);setNotice("");const db=createClient();if(!db){setNotice("Connect Supabase in Vercel before saving a member profile.");setSaving(false);return;}const {error}=await db.from("member_profiles").update({display_name:displayName.trim(),username:username.trim().toLowerCase(),bio:bio.trim()}).eq("user_id",userId);setNotice(error?error.message:"Profile updated.");setSaving(false);}
  async function signOut(){const db=createClient();if(!db){window.location.href="/";return;}await db.auth.signOut();window.location.href="/";}
  return <main className="tmd-app-shell min-h-screen px-4 py-8 text-white"><div className="mx-auto max-w-xl"><Link href="/" className="text-sm text-zinc-400">← Back to Home</Link><div className="mt-8 rounded-3xl border border-white/10 bg-[#111426]/90 p-6 sm:p-8"><p className="text-[10px] font-bold tracking-[.35em] text-violet-200">YOUR DISTRICT IDENTITY</p><h1 className="mt-3 text-3xl font-black">Member profile</h1>{loading?<p className="mt-6 text-sm text-zinc-500">Loading profile…</p>:<><p className="mt-2 text-xs text-zinc-500">{email}</p><div className="mt-7 space-y-4"><label className="block text-xs text-zinc-300">Display name<input value={displayName} onChange={e=>setDisplayName(e.target.value)} maxLength={60} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm"/></label><label className="block text-xs text-zinc-300">Username<input value={username} onChange={e=>setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g,""))} minLength={3} maxLength={24} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm"/></label><label className="block text-xs text-zinc-300">About you<textarea value={bio} onChange={e=>setBio(e.target.value)} maxLength={280} rows={3} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm"/></label><button onClick={save} disabled={saving} className="rounded-full bg-violet-300 px-5 py-3 text-xs font-black text-slate-950 disabled:opacity-50">{saving?"Saving…":"Save profile"}</button></div><p role="status" className="mt-4 text-xs text-violet-200">{notice}</p><button onClick={signOut} className="mt-6 border-t border-white/10 pt-5 text-xs text-zinc-400">Sign out</button></>}</div></div></main>;
}
