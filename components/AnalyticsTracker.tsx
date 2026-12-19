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
    let idleId: number | undefined;
    let timeoutId: number | undefined;

    const record = async () => {
      try {
        const db = createClient();
        if (!db) return;

        // Read the locally cached session; avoid a separate auth.getUser()
        // network round-trip on every client-side page navigation.
        const { data: { session } } = await db.auth.getSession();
        if (cancelled) return;

        await db.from("analytics_events").insert({
          event_type: "page_view",
          session_id: getSessionId(),
          user_id: session?.user?.id ?? null,
          path: pathname.slice(0, 300),
        });
      } catch {
        // Analytics must never interrupt the member experience.
      }
    };

    // Let the destination render first. Analytics runs only when the browser
    // is idle, or after a short fallback delay on browsers without idle callbacks.
    if ("requestIdleCallback" in window) {
      idleId = window.requestIdleCallback(() => { void record(); }, { timeout: 1500 });
    } else {
      timeoutId = window.setTimeout(() => { void record(); }, 300);
    }

    return () => {
      cancelled = true;
      if (idleId !== undefined && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [pathname]);

  return null;
}
