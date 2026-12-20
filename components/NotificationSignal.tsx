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
      aria-label={count ? `The Signal, ${count} unread notifications` : "The Signal"}
      title="The Signal"
      className="relative inline-flex h-11 w-11 items-center justify-center text-white transition-colors hover:text-red-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-400"
    >
      <svg viewBox="0 0 24 24" className="h-[26px] w-[26px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 21V9" />
        <path d="m8 21 4-12 4 12" />
        <path d="M7 15h10M9 9l3-6 3 6" />
        <path d="M3.5 8.5a12 12 0 0 1 0 7M20.5 8.5a12 12 0 0 0 0 7" />
        <path d="M1 5a17 17 0 0 1 0 14M23 5a17 17 0 0 0 0 14" />
      </svg>
      {count > 0 && (
        <span className="absolute right-0 top-0 flex h-[17px] min-w-[17px] items-center justify-center rounded-full border-2 border-black bg-[#e53945] px-1 text-[9px] font-black leading-none text-white">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
