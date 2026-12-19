"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type IdleWindow = Window & {
  requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
  cancelIdleCallback?: (handle: number) => void;
};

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
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const browserWindow = window as IdleWindow;

    const record = async () => {
      try {
        const db = createClient();
        if (!db) return;

        // Use the locally cached session instead of a separate user lookup.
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

    // Render the destination first; record analytics when the browser is idle.
    if (typeof browserWindow.requestIdleCallback === "function") {
      idleId = browserWindow.requestIdleCallback(() => { void record(); }, { timeout: 1500 });
    } else {
      timeoutId = setTimeout(() => { void record(); }, 300);
    }

    return () => {
      cancelled = true;
      if (idleId !== undefined) browserWindow.cancelIdleCallback?.(idleId);
      if (timeoutId !== undefined) clearTimeout(timeoutId);
    };
  }, [pathname]);

  return null;
}
