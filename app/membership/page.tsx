"use client";

import Link from "next/link";
import { useState } from "react";

export default function MembershipPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function join() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/monetization/membership/checkout", { method: "POST" });
      const result = await response.json();
      if (response.status === 401) { window.location.assign("/join?mode=login&next=/membership"); return; }
      if (!response.ok) throw new Error(result.error || "Membership checkout is unavailable.");
      if (!result.checkoutUrl) throw new Error("Square did not return a membership checkout link.");
      window.location.assign(result.checkoutUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Membership checkout is unavailable.");
      setBusy(false);
    }
  }
  return <main className="flex min-h-screen items-center justify-center bg-[#080808] px-5 py-12 text-white">
    <section className="w-full max-w-lg rounded-[28px] border border-white/10 bg-[#111] p-7 sm:p-9">
      <Link href="/" className="text-[10px] font-bold tracking-[.22em] text-zinc-500">← THE MEMBERS DISTRICT</Link>
      <p className="mt-8 text-[9px] font-black tracking-[.3em] text-red-300">DISTRICT MEMBERSHIP</p>
      <h1 className="mt-3 text-4xl font-black">Get inside.</h1>
      <p className="mt-3 text-sm leading-6 text-zinc-400">Support the District and unlock the paid member experience.</p>
      <div className="mt-7 flex items-end gap-2"><span className="text-5xl font-black">$4.99</span><span className="pb-2 text-xs text-zinc-500">/ month</span></div>
      <ul className="mt-6 space-y-3 text-sm text-zinc-300"><li>• Quarterly member drop</li><li>• Member gift</li><li>• 25% off TMD events</li><li>• 50% off eligible home-market shows</li></ul>
      {error && <p role="alert" className="mt-5 rounded-xl border border-red-400/20 p-3 text-xs leading-5 text-red-200">{error}</p>}
      <button onClick={join} disabled={busy} className="mt-7 w-full rounded-full bg-red-600 px-6 py-4 text-[10px] font-black uppercase tracking-[.18em] disabled:opacity-50">{busy ? "Opening secure checkout…" : "Join The Members District"}</button>
      <p className="mt-3 text-center text-[9px] leading-5 text-zinc-600">Recurring membership checkout is hosted securely by Square. Membership activates after Square confirms the payment.</p>
    </section>
  </main>;
}
