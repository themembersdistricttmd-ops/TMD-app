"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function JoinPage() {
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setNotice(""); setError("");
    try {
      const db = createClient();
      if (!db) throw new Error("TMD sign-in is not active yet. Connect the Supabase URL and public key in Vercel first.");
      if (mode === "signup") {
        const { data, error } = await db.auth.signUp({ email, password, options: { data: { display_name: name.trim(), username: username.trim().toLowerCase() } } });
        if (error) throw error;
        setNotice(data.session ? "Your District account is ready. Welcome in." : "Check your email to confirm your account, then come back and sign in.");
      } else {
        const { error } = await db.auth.signInWithPassword({ email, password });
        if (error) throw error;
        window.location.href = "/";
      }
    } catch (e) { setError(e instanceof Error ? e.message : "We couldn't complete that request."); }
    finally { setBusy(false); }
  }
  return <main className="tmd-app-shell min-h-screen px-4 py-10 text-white"><div className="mx-auto max-w-md"><Link href="/" className="text-sm text-zinc-400">← Back to the District</Link><div className="mt-10 rounded-3xl border border-white/10 bg-[#111426]/90 p-6 shadow-2xl shadow-black/30 sm:p-8"><p className="text-[10px] font-bold tracking-[.35em] text-violet-200">THE MEMBERS DISTRICT</p><h1 className="mt-3 text-3xl font-black">{mode === "signup" ? "Find your place." : "Welcome back."}</h1><p className="mt-2 text-sm leading-6 text-zinc-400">{mode === "signup" ? "Create your member account and be part of the first District chapter." : "Sign in to post, follow members and join the conversation."}</p><div className="mt-6 grid grid-cols-2 rounded-full border border-white/10 bg-black/20 p-1"><button type="button" onClick={()=>{setMode("signup");setError("");setNotice("");}} className={mode==="signup"?"rounded-full bg-violet-300 py-2 text-xs font-bold text-slate-950":"py-2 text-xs text-zinc-400"}>Create account</button><button type="button" onClick={()=>{setMode("login");setError("");setNotice("");}} className={mode==="login"?"rounded-full bg-violet-300 py-2 text-xs font-bold text-slate-950":"py-2 text-xs text-zinc-400"}>Sign in</button></div><form onSubmit={submit} className="mt-6 space-y-4">{mode==="signup"&&<><label className="block text-xs text-zinc-300">Display name<input value={name} onChange={e=>setName(e.target.value)} required maxLength={60} autoComplete="name" className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none focus:border-violet-300/60"/></label><label className="block text-xs text-zinc-300">Username<input value={username} onChange={e=>setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g,""))} required minLength={3} maxLength={24} autoComplete="username" className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none focus:border-violet-300/60"/><span className="mt-1 block text-[10px] text-zinc-500">Letters, numbers and underscores.</span></label></>}<label className="block text-xs text-zinc-300">Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email" className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none focus:border-violet-300/60"/></label><label className="block text-xs text-zinc-300">Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={8} autoComplete={mode==="signup"?"new-password":"current-password"} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none focus:border-violet-300/60"/></label><button disabled={busy} className="w-full rounded-full bg-gradient-to-r from-violet-300 to-fuchsia-300 px-5 py-3 text-sm font-black text-slate-950 disabled:opacity-50">{busy?"One moment…":mode==="signup"?"Join the District":"Sign in"}</button></form>{error&&<p role="alert" className="mt-4 rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-xs text-red-200">{error}</p>}{notice&&<p role="status" className="mt-4 rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-3 text-xs text-emerald-200">{notice}</p>}<p className="mt-6 text-center text-[10px] leading-5 text-zinc-500">By joining, you agree to keep the District respectful. Artist publishing access is approved separately by TMD.</p></div></div></main>;
}
