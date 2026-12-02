"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/**
 * Refreshes the current Next.js App Router route whenever the tab regains focus
 * or becomes visible again, without using background polling intervals.
 */
export function useAutoRefreshOnFocus(enabled = true) {
  const router = useRouter();
  const lastRefreshRef = useRef(0);

  useEffect(() => {
    if (!enabled) return;

    const triggerRefresh = () => {
      const now = Date.now();
      if (now - lastRefreshRef.current < 1500) return;
      lastRefreshRef.current = now;
      router.refresh();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        triggerRefresh();
      }
    };

    window.addEventListener("focus", triggerRefresh);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("focus", triggerRefresh);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [enabled, router]);
}
