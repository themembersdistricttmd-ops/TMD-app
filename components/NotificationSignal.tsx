"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function NotificationSignal() {
  const [count, setCount] = useState(0);
  const [signedIn, setSignedIn] = useState(false);

  const loadCount = useCallback(async () => {
    const db = createClient();
    const { data: { user } } = await db.auth.getUser();
    setSignedIn(Boolean(user));
    if (!user) { setCount(0); return; }
    const { count: unread, error } = await db
      .from("member_notifications")
      .select("id", { count: "exact", head: true })
      .eq("recipient_id", user.id)
      .is("read_at", null);
    if (!error) setCount(unread || 0);
  }, []);

  useEffect(() => {
    void loadCount();
    const onFocus = () => { void loadCount(); };
    const onVisible = () => { if (document.visibilityState === "visible") void loadCount(); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    const db = createClient();
    const { data: listener } = db.auth.onAuthStateChange(() => { void loadCount(); });
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
      listener.subscription.unsubscribe();
    };
  }, [loadCount]);

  return (
    <Link
      href={signedIn ? "/notifications" : "/join?mode=login&next=/notifications"}
      aria-label={count ? `The Signal, ${count} unread` : "The Signal"}
      className="relative inline-flex h-11 items-center gap-2.5 rounded-full border border-white/15 bg-[#101010] px-4 text-white transition hover:border-red-400/60 hover:text-red-200"
    >
      <svg viewBox="0 0 24 24" className="h-[21px] w-[21px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 21V9" />
        <path d="m8 21 4-12 4 12" />
        <path d="M7 15h10M9 9l3-6 3 6" />
        <path d="M3.5 8.5a12 12 0 0 1 0 7M20.5 8.5a12 12 0 0 0 0 7" />
        <path d="M1 5a17 17 0 0 1 0 14M23 5a17 17 0 0 0 0 14" />
      </svg>
      <span className="text-[10px] font-black tracking-[.18em]">THE SIGNAL</span>
      {count > 0 && <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#e53945] px-1 text-[9px] font-black leading-none text-white">{count > 99 ? "99+" : count}</span>}
    </Link>
  );
}
