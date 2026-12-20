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
      <svg viewBox="0 0 32 32" className="h-[30px] w-[30px]" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {/* Transmission waves */}
        <path d="M5.1 10.1a15.3 15.3 0 0 0 0 11.8M26.9 10.1a15.3 15.3 0 0 1 0 11.8" />
        <path d="M2.2 6.8a20.2 20.2 0 0 0 0 18.4M29.8 6.8a20.2 20.2 0 0 1 0 18.4" />
        {/* Tall steel lattice mast */}
        <path d="M16 4.2 8.1 28h15.8L16 4.2Z" />
        {/* Cross members */}
        <path d="M12.9 13.5h6.2M11.2 18.7h9.6M9.5 23.8h13" />
        {/* Cross-braced steel sections */}
        <path d="m12.9 13.5 6.7 5.2-8.4 5.1 11.3 4.2M19.1 13.5l-6.7 5.2 8.4 5.1-11.3 4.2" />
        {/* Antenna crown */}
        <path d="M16 4.2V1.8M13.7 4.9h4.6" />
      </svg>
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute right-[5px] top-[5px] h-[8px] w-[8px] rounded-full border border-black bg-[#e53945]"
        />
      )}
    </Link>
  );
}
