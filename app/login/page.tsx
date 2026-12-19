"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

function safeNext(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")
    ? value
    : "/profile";
}

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [returnTo, setReturnTo] = useState("/profile");

  useEffect(() => {
    const destination = safeNext(new URLSearchParams(window.location.search).get("next"));
    setReturnTo(destination);
    const db = createClient();
    db.auth.getUser().then(({ data }) => {
      if (data.user) window.location.replace(destination);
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
    <main className="tmd-login-screen flex min-h-[100svh] items-center justify-center px-5 py-7 text-white">
      <section className="w-full max-w-md">
        <div className="mb-7 flex justify-center">
          <img
            src="/tmd-logo.svg"
            alt="TMD — The Members District"
            className="h-auto w-[min(46vw,190px)]"
          />
        </div>

        <div className="rounded-[28px] border border-white/10 bg-[#0a0a0a] p-6 shadow-[0_24px_80px_rgba(0,0,0,.55)] sm:p-8">
          <p className="text-[10px] font-black tracking-[.32em] text-[#f05a65]">THE MEMBERS DISTRICT</p>
          <h1 className="mt-3 text-3xl font-black tracking-tight">Welcome back.</h1>
          <p className="mt-2 text-sm leading-6 text-white/55">Sign in to enter your District.</p>

          <form onSubmit={submit} className="mt-7 space-y-4">
            <label className="block text-xs font-semibold text-white/75">
              Email address
              <input
                required
                type="email"
                autoComplete="email"
                autoFocus
                value={email}
                onChange={event => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="mt-2 w-full rounded-xl border border-white/15 bg-black px-4 py-3.5 text-base text-white outline-none transition placeholder:text-white/30 focus:border-[#e53945]"
              />
            </label>

            <label className="block text-xs font-semibold text-white/75">
              Password
              <input
                required
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={event => setPassword(event.target.value)}
                placeholder="Your password"
                className="mt-2 w-full rounded-xl border border-white/15 bg-black px-4 py-3.5 text-base text-white outline-none transition placeholder:text-white/30 focus:border-[#e53945]"
              />
            </label>

            {error && (
              <p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/10 p-3 text-xs leading-5 text-red-200">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-[#e53945] px-5 py-4 text-sm font-black tracking-wide text-white transition hover:bg-[#f04b56] disabled:opacity-50"
            >
              {busy ? "Signing in…" : "SIGN IN"}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-white/45">
          New to TMD?{" "}
          <Link
            href="/join?mode=signup&compact=1"
            className="font-bold text-white underline decoration-[#e53945] underline-offset-4"
          >
            Create your free account
          </Link>
        </p>
      </section>
    </main>
  );
}
