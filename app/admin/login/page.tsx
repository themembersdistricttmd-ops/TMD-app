"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function AdminLoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const supabase = createClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError || !data.user) {
        setError(signInError?.message || "Those login details were not accepted.");
        return;
      }

      const { data: admin, error: adminError } = await supabase
        .from("admin_users")
        .select("user_id")
        .eq("user_id", data.user.id)
        .maybeSingle();

      if (adminError) {
        await supabase.auth.signOut();
        setError("TMD could not verify owner access. Check the admin_users table and its permissions.");
        return;
      }
      if (!admin) {
        await supabase.auth.signOut();
        setError("This account does not have TMD owner access yet.");
        return;
      }

      router.replace("/admin");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "TMD could not complete the login.");
    } finally {
      setBusy(false);
    }
  }

  const queryError = searchParams.get("error");
  return (
    <main className="min-h-screen bg-black text-white flex items-center justify-center p-6">
      <section className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-8">
        <Link href="/" className="text-sm text-zinc-400 hover:text-white">← TMD homepage</Link>
        <p className="mt-8 text-xs tracking-[0.35em] text-zinc-500">THE MEMBERS DISTRICT</p>
        <h1 className="mt-3 text-3xl font-bold">CEO / Owner Login</h1>
        <p className="mt-2 text-sm text-zinc-400">Sign in to open your TMD management dashboard.</p>
        {(error || queryError) && <p role="alert" className="mt-5 rounded-lg border border-red-900 bg-red-950/40 p-3 text-sm text-red-200">{error || "Please sign in again to continue."}</p>}
        <form onSubmit={signIn} className="mt-6 grid gap-4">
          <label className="grid gap-2 text-sm">Email
            <input value={email} onChange={e => setEmail(e.target.value)} name="email" type="email" autoComplete="username" required className="rounded-lg border border-zinc-700 bg-black px-3 py-3 text-white" />
          </label>
          <label className="grid gap-2 text-sm">Password
            <input value={password} onChange={e => setPassword(e.target.value)} name="password" type="password" autoComplete="current-password" required className="rounded-lg border border-zinc-700 bg-black px-3 py-3 text-white" />
          </label>
          <button disabled={busy} className="rounded-lg bg-white px-4 py-3 font-semibold text-black disabled:opacity-50" type="submit">{busy ? "Signing in…" : "Enter TMD Dashboard"}</button>
        </form>
      </section>
    </main>
  );
}
