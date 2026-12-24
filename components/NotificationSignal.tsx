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
    const db = createClient();
    let channel: any = null;
    let active = true;
    const subscribeToUser = (userId: string) => {
      if (channel) void db.removeChannel(channel);
      channel = db.channel("member-notifications-" + userId)
        .on("postgres_changes", {
          event: "INSERT",
          schema: "public",
          table: "member_notifications",
          filter: "recipient_id=eq." + userId,
        }, () => { void loadCount(); })
        .subscribe();
    };
    void loadCount();
    void db.auth.getUser().then(({ data }) => {
      if (active && data.user) subscribeToUser(data.user.id);
    });
    const onFocus = () => { void loadCount(); };
    const onVisible = () => { if (document.visibilityState === "visible") void loadCount(); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    const { data: listener } = db.auth.onAuthStateChange((_event, session) => {
      void loadCount();
      if (session?.user) subscribeToUser(session.user.id);
      else if (channel) { void db.removeChannel(channel); channel = null; }
    });
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
      active = false;
      listener.subscription.unsubscribe();
      if (channel) void db.removeChannel(channel);
    };
  }, [loadCount]);

  return (
    <Link
      href={signedIn ? "/notifications" : "/join?mode=login&next=/notifications"}
      aria-label={count ? `The Signal, ${count} unread notifications` : "The Signal"}
      title="The Signal"
      className="relative inline-flex h-11 w-11 items-center justify-center text-white transition-colors hover:text-red-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-400"
    >
      <svg viewBox="0 0 32 34" className="h-[30px] w-[30px]" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {/* Broadcast signal arcs centered directly over the antenna tip */}
        <path d="M6 10 Q16 0 26 10" />
        <path d="M10 12 Q16 6 22 12" />
        {/* Tall steel lattice mast */}
        <path d="M16 14 8.1 32h15.8L16 14Z" />
        {/* Cross members */}
        <path d="M12.9 20.5h6.2M11.2 24.3h9.6M9.5 28.1h13" />
        {/* Cross-braced steel sections */}
        <path d="m12.9 20.5 6.7 3.8-8.4 3.8 11.3 4.0M19.1 20.5l-6.7 3.8 8.4 3.8-11.3 4.0" />
        {/* Antenna tip directly beneath the signal arcs */}
        <path d="M16 14V12M13.7 14.7h4.6" />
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
