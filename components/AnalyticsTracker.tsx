"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function getSessionId() {
  const key = "tmd_analytics_session";
  let id = window.sessionStorage.getItem(key);
  if (!id) {
    id = window.crypto.randomUUID();
    window.sessionStorage.setItem(key, id);
  }
  return id;
}

export default function AnalyticsTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;

    let cancelled = false;
    const record = async () => {
      try {
        const db = createClient();
        const { data: { user } } = await db.auth.getUser();
        if (cancelled) return;
        await db.from("analytics_events").insert({
          event_type: "page_view",
          session_id: getSessionId(),
          user_id: user?.id ?? null,
          path: pathname.slice(0, 300),
        });
      } catch {
        // Analytics must never interrupt the member experience.
      }
    };

    void record();
    return () => { cancelled = true; };
  }, [pathname]);

  return null;
}
