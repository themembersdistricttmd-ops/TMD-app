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
