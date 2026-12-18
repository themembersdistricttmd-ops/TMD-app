"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function AdminLoginPage() {
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [newPassword,setNewPassword]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [mode,setMode]=useState<"login"|"forgot"|"recovery">("login");

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash.includes("type=recovery")) {
      setMode("recovery");
      setNotice("Choose a new password for your TMD owner account.");
    }
  }, []);

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    const db=createClient();
    if(!db){setError("Admin sign-in is unavailable because Supabase is not configured.");setBusy(false);return;}
    try {
      if (mode === "forgot") {
        const {error:resetError}=await db.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
          redirectTo: window.location.origin + "/admin/login",
        });
        if(resetError) throw resetError;
        setNotice("If this email belongs to a TMD account, a password reset link has been sent. Check your inbox.");
        setBusy(false);
        return;
      }
      if (mode === "recovery") {
        if (newPassword.length < 8) throw new Error("Use a password with at least 8 characters.");
        const {error:updateError}=await db.auth.updateUser({password:newPassword});
        if(updateError) throw updateError;
        setPassword(newPassword);
        setNewPassword("");
        setMode("login");
        setNotice("Password updated. Sign in with your new password.");
        window.history.replaceState(null, "", window.location.pathname);
        setBusy(false);
        return;
      }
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
      setError(err instanceof Error?err.message:"Unable to complete this request.");
      setBusy(false);
    }
  }

  return <main className="min-h-screen bg-[#050a12] px-5 py-12 text-white">
    <div className="mx-auto max-w-md">
      <Link href="/" className="text-sm text-zinc-400 hover:text-white">← Back to TMD</Link>
      <section className="mt-10 rounded-3xl border border-sky-300/20 bg-[#081321] p-7 shadow-2xl">
        <p className="text-[10px] font-black tracking-[.35em] text-sky-300">THE MEMBERS DISTRICT · OWNER ACCESS</p>
        <h1 className="mt-3 text-3xl font-black">{mode==="forgot"?"Reset your password":mode==="recovery"?"Choose a new password":"TMD Management"}</h1>
        <p className="mt-2 text-sm leading-6 text-zinc-400">{mode==="forgot"?"Enter your owner account email and we’ll send a secure reset link.":mode==="recovery"?"Create a new password for your authorized TMD owner account.":"Sign in with an account already authorized in the TMD admin roster."}</p>
        <form onSubmit={submit} className="mt-7 grid gap-4">
          {mode!=="recovery"&&<label className="grid gap-2 text-xs font-semibold text-zinc-300">Email<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} className="rounded-xl border border-white/10 bg-black px-4 py-3 text-sm text-white outline-none focus:border-sky-300/50"/></label>}
          {mode==="login"&&<label className="grid gap-2 text-xs font-semibold text-zinc-300">Password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} className="rounded-xl border border-white/10 bg-black px-4 py-3 text-sm text-white outline-none focus:border-sky-300/50"/></label>}
          {mode==="recovery"&&<label className="grid gap-2 text-xs font-semibold text-zinc-300">New password<input type="password" autoComplete="new-password" minLength={8} required value={newPassword} onChange={e=>setNewPassword(e.target.value)} className="rounded-xl border border-white/10 bg-black px-4 py-3 text-sm text-white outline-none focus:border-sky-300/50"/></label>}
          {error&&<p role="alert" className="rounded-xl border border-rose-300/20 bg-rose-300/10 p-3 text-xs leading-5 text-rose-100">{error}</p>}
          {notice&&<p role="status" className="rounded-xl border border-sky-300/20 bg-sky-300/10 p-3 text-xs leading-5 text-sky-100">{notice}</p>}
          <button disabled={busy} className="rounded-xl bg-sky-300 px-5 py-3 text-sm font-black text-[#04101c] disabled:opacity-50">{busy?"Please wait…":mode==="forgot"?"Send password reset link":mode==="recovery"?"Save new password":"Sign in to management"}</button>
        </form>
        <div className="mt-5 text-center text-xs">
          {mode==="login"?<button type="button" onClick={()=>{setMode("forgot");setError("");setNotice("");}} className="text-sky-200 hover:text-white">Forgot password?</button>:<button type="button" onClick={()=>{setMode("login");setError("");setNotice("");}} className="text-sky-200 hover:text-white">Back to owner login</button>}
        </div>
      </section>
    </div>
  </main>;
}
