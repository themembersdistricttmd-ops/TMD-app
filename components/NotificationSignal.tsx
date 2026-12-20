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
      <svg
        viewBox="0 0 40 40"
        className="h-[30px] w-[30px]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {/* Transmission waves */}
        <path d="M13.2 8.2a10 10 0 0 0 0 13.6" />
        <path d="M9.2 4.3a15.5 15.5 0 0 0 0 21.4" />
        <path d="M5.5 1.5a20 20 0 0 0 0 27" />
        <path d="M26.8 8.2a10 10 0 0 1 0 13.6" />
        <path d="M30.8 4.3a15.5 15.5 0 0 1 0 21.4" />
        <path d="M34.5 1.5a20 20 0 0 1 0 27" />

        {/* Lattice transmission tower */}
        <circle cx="20" cy="8" r="2.5" fill="currentColor" stroke="none" />
        <path d="M20 11 9 35h22L20 11Z" />
        <path d="M13.2 26h13.6M16.1 19.7h7.8M11 31h18" />
        <path d="m14.1 24 11.8-4.3M25.9 24l-11.8-4.3M11 31l18-5M29 31l-18-5" />
        <path d="M9 35h22" />
      </svg>
      {count > 0 && (
        <span
          className="absolute right-[5px] top-[5px] h-[8px] w-[8px] rounded-full bg-[#e53945]"
          aria-hidden="true"
        />
      )}
    </Link>
  );
}
