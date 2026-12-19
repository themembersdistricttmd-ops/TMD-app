"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [returnTo, setReturnTo] = useState("/profile");

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("next");
    if (requested && requested.startsWith("/") && !requested.startsWith("//")) setReturnTo(requested);
    const db = createClient();
    db.auth.getUser().then(({ data }) => {
      if (data.user) window.location.replace("/profile");
    });
  }, []);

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
    <main className="tmd-app-shell min-h-screen px-4 pb-12 pt-5 text-white sm:pt-8">
      <section className="mx-auto w-full max-w-md rounded-[30px] border border-white/10 bg-[#080808] p-6 shadow-[0_28px_100px_rgba(0,0,0,.65)] sm:p-9">
        <Link href="/" className="text-xs font-bold text-zinc-500 transition hover:text-white">← Back to TMD</Link>
        <p className="mt-7 text-[10px] font-black tracking-[.3em] text-[#e95a64]">TMD / THE MEMBERS DISTRICT</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight">Welcome back.</h1>
        <p className="mt-2 text-sm leading-6 text-zinc-400">Sign in to your account and step back into your District.</p>
        <form onSubmit={submit} className="mt-7 space-y-5">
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
    </main>
  );
}
