"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [returnTo, setReturnTo] = useState("/profile");

  useEffect(() => {
    const requested = searchParams.get("next");
    if (requested && requested.startsWith("/") && !requested.startsWith("//")) setReturnTo(requested);
    const db = createClient();
    db.auth.getUser().then(({ data }) => {
      if (data.user) window.location.replace("/profile");
    });
  }, [searchParams]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const db = createClient();
      const { error: signInError } = await db.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (signInError) throw signInError;
      window.location.assign(returnTo);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We couldn't sign you in. Please try again.");
      setBusy(false);
    }
  }

  return (
    <main className="tmd-app-shell min-h-screen px-4 pb-32 pt-8 text-white sm:pt-12">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-[30px] border border-white/10 bg-[#080808] shadow-[0_28px_100px_rgba(0,0,0,.65)] lg:grid-cols-[1.05fr_.95fr]">
        <section className="relative flex min-h-[260px] flex-col justify-between overflow-hidden border-b border-white/10 bg-[radial-gradient(ellipse_at_80%_10%,rgba(229,57,69,.24),transparent_42%),linear-gradient(145deg,#171010,#050505_75%)] p-7 sm:p-10 lg:border-b-0 lg:border-r">
          <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -right-4 -top-8 h-48 w-48 rounded-full border border-[#e53945]/25" />
          <div className="relative">
            <p className="text-[10px] font-black tracking-[.36em] text-[#f06b73]">TMD / THE MEMBERS DISTRICT</p>
            <h1 className="mt-8 max-w-xl text-5xl font-black leading-[.94] tracking-[-.06em] sm:text-6xl">YOUR PEOPLE.<br/><span className="text-[#e53945]">YOUR PLACE.</span></h1>
            <p className="mt-5 max-w-md text-sm leading-7 text-zinc-300">A different kind of access. Music, culture, limited releases and real-world experiences — connected through The Members District.</p>
          </div>
          <div className="relative mt-10 flex flex-wrap gap-2">
            {["FIRST LOOKS", "DISTRICT DROPS", "REAL CONNECTIONS"].map(label => <span key={label} className="rounded-full border border-white/15 bg-black/25 px-3 py-2 text-[9px] font-black tracking-[.15em] text-zinc-300">{label}</span>)}
          </div>
        </section>
        <section className="p-6 sm:p-10">
          <Link href="/" className="text-xs font-bold text-zinc-500 transition hover:text-white">← Back to TMD</Link>
          <p className="mt-9 text-[10px] font-black tracking-[.3em] text-[#e95a64]">MEMBER ACCESS</p>
          <h2 className="mt-3 text-3xl font-black tracking-tight">Welcome back.</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-400">Sign in to your account and step back into your District.</p>
          <form onSubmit={submit} className="mt-8 space-y-5">
            <label className="block text-xs font-semibold text-zinc-300">Email address
              <input required type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" className="mt-2 w-full rounded-2xl border border-white/10 bg-black px-4 py-4 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-[#e53945]" />
            </label>
            <label className="block text-xs font-semibold text-zinc-300">Password
              <input required type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Your password" className="mt-2 w-full rounded-2xl border border-white/10 bg-black px-4 py-4 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-[#e53945]" />
            </label>
            {error && <p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/10 p-3 text-xs leading-5 text-red-200">{error}</p>}
            <button disabled={busy} className="w-full rounded-2xl bg-[#e53945] px-5 py-4 text-sm font-black text-white transition hover:bg-[#f04b56] disabled:opacity-50">{busy ? "Signing in…" : "Sign in to TMD"}</button>
          </form>
          <div className="mt-7 border-t border-white/10 pt-6">
            <p className="text-sm text-zinc-400">New to the District?</p>
            <Link href="/join?mode=signup&compact=1" className="mt-3 flex w-full items-center justify-center rounded-2xl border border-white/20 px-5 py-4 text-sm font-bold text-white transition hover:border-[#e53945] hover:bg-[#e53945]/10">Create your TMD account <span className="ml-2 text-[#e95a64]">↗</span></Link>
          </div>
          <p className="mt-6 text-center text-[10px] leading-5 text-zinc-600">TMD — The Members District · 18+ community</p>
        </section>
      </div>
    </main>
  );
}
