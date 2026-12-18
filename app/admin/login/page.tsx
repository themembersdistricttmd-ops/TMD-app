"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function AdminLoginPage() {
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
    const db=createClient();
    if(!db){setError("Admin sign-in is unavailable because Supabase is not configured.");setBusy(false);return;}
    try {
      const {error:signInError}=await db.auth.signInWithPassword({email:email.trim().toLowerCase(),password});
      if(signInError) throw signInError;
      const {data:{user},error:userError}=await db.auth.getUser();
      if(userError||!user) throw new Error("Your session could not be verified.");
      const {data:admin,error:adminError}=await db.from("admin_users").select("user_id").eq("user_id",user.id).maybeSingle();
      if(adminError||!admin){
        await db.auth.signOut();
        throw new Error("This account is not authorized to access TMD management.");
      }
      window.location.assign("/admin");
    } catch(err) {
      setError(err instanceof Error?err.message:"Unable to sign in.");
      setBusy(false);
    }
  }

  return <main className="min-h-screen bg-[#050a12] px-5 py-12 text-white">
    <div className="mx-auto max-w-md">
      <Link href="/" className="text-sm text-zinc-400 hover:text-white">← Back to TMD</Link>
      <section className="mt-10 rounded-3xl border border-sky-300/20 bg-[#081321] p-7 shadow-2xl">
        <p className="text-[10px] font-black tracking-[.35em] text-sky-300">THE MEMBERS DISTRICT · OWNER ACCESS</p>
        <h1 className="mt-3 text-3xl font-black">TMD Management</h1>
        <p className="mt-2 text-sm leading-6 text-zinc-400">Sign in with an account already authorized in the TMD admin roster.</p>
        <form onSubmit={submit} className="mt-7 grid gap-4">
          <label className="grid gap-2 text-xs font-semibold text-zinc-300">Email<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} className="rounded-xl border border-white/10 bg-black px-4 py-3 text-sm text-white outline-none focus:border-sky-300/50"/></label>
          <label className="grid gap-2 text-xs font-semibold text-zinc-300">Password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} className="rounded-xl border border-white/10 bg-black px-4 py-3 text-sm text-white outline-none focus:border-sky-300/50"/></label>
          {error&&<p role="alert" className="rounded-xl border border-rose-300/20 bg-rose-300/10 p-3 text-xs leading-5 text-rose-100">{error}</p>}
          <button disabled={busy} className="rounded-xl bg-sky-300 px-5 py-3 text-sm font-black text-[#04101c] disabled:opacity-50">{busy?"Verifying access…":"Sign in to management"}</button>
        </form>
      </section>
    </div>
  </main>;
}
