"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function TMDGlobalHeader() {
  const [isOwner, setIsOwner] = useState(false);

  useEffect(() => {
    const db = createClient();
    let active = true;

    async function checkOwner(userId?: string) {
      if (!userId) {
        if (active) setIsOwner(false);
        return;
      }
      const { data, error } = await db
        .from("admin_users")
        .select("user_id")
        .eq("user_id", userId)
        .maybeSingle();
      if (active) setIsOwner(!error && Boolean(data));
    }

    db.auth.getSession().then(({ data }) => {
      void checkOwner(data.session?.user.id);
    });

    const { data: listener } = db.auth.onAuthStateChange((_event, session) => {
      void checkOwner(session?.user.id);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  return (
    <header className="tmd-global-header">
      <Link href="/" aria-label="TMD — The Members District home">
        <img src="/tmd-logo.svg" alt="TMD — The Members District" />
      </Link>
      <Link
        href="/closet"
        className="ml-auto mr-3 inline-flex items-center gap-2 rounded-full border border-white/15 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-white transition hover:border-red-400/60 hover:text-red-200"
        aria-label="Open The Members District merchandise store"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 8h14l1 13H4L5 8Z" />
          <path d="M9 9V6a3 3 0 0 1 6 0v3" />
        </svg>
        Store
      </Link>
      {isOwner && (
        <Link
          href="/admin"
          className="tmd-owner-dashboard-link"
          aria-label="Open CEO Dashboard"
        >
          CEO Dashboard
        </Link>
      )}
    </header>
  );
}
