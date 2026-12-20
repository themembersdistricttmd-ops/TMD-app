"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

export default function TMDPageSwipeBack() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const routeStack = useRef<string[]>([pathname]);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const stack = routeStack.current;
    if (stack[stack.length - 1] !== pathname) {
      stack.push(pathname);
      if (stack.length > 30) stack.shift();
    }
  }, [pathname]);

  useEffect(() => {
    function onTouchStart(event: TouchEvent) {
      if (event.touches.length !== 1) {
        touchStart.current = null;
        return;
      }
      const target = event.target;
      if (target instanceof Element && target.closest(
        'input,textarea,select,button,a,[role="dialog"],[role="button"],[data-no-swipe], [data-horizontal-scroll],.tmd-bottom-nav,.reactEasyCrop_Container'
      )) {
        touchStart.current = null;
        return;
      }
      const touch = event.touches[0];
      // Start at the left edge, like the familiar iOS/Instagram back gesture.
      touchStart.current = touch.clientX <= 36
        ? { x: touch.clientX, y: touch.clientY }
        : null;
    }

    function onTouchEnd(event: TouchEvent) {
      const start = touchStart.current;
      touchStart.current = null;
      if (!start || event.changedTouches.length !== 1) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (dx < 88 || Math.abs(dy) > 64 || Math.abs(dy) > Math.abs(dx) * 0.65) return;

      const stack = routeStack.current;
      if (stack.length > 1) {
        stack.pop();
        router.back();
      } else if (pathname !== "/") {
        router.push("/");
      }
    }

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
    };
  }, [pathname, router]);

  return null;
}
