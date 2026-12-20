"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function NotificationHeart() {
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
    window.addEventListener("focus", onFocus);
    const db = createClient();
    const { data: listener } = db.auth.onAuthStateChange(() => { void loadCount(); });
    return () => {
      window.removeEventListener("focus", onFocus);
      listener.subscription.unsubscribe();
    };
  }, [loadCount]);

  return (
    <Link href={signedIn ? "/notifications" : "/join?mode=login&next=/notifications"}
      aria-label={count ? `Notifications, ${count} unread` : "Notifications"}
      className="relative flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#101010] text-white transition hover:border-red-400/60 hover:text-red-300">
      <svg viewBox="0 0 24 24" className="h-[21px] w-[21px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20.8 8.7c0 4.2-8.8 11-8.8 11s-8.8-6.8-8.8-11A4.7 4.7 0 0 1 12 6.2a4.7 4.7 0 0 1 8.8 2.5Z"/>
      </svg>
      {count > 0 && <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-black bg-[#e53945] px-1 text-[9px] font-black leading-none text-white">{count > 99 ? "99+" : count}</span>}
    </Link>
  );
}
