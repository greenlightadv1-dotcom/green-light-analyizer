"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Tells the server the device's time zone (a non-identifying string such as
 * "Africa/Cairo") so the subscription page can compare it with the connection's
 * country. Sets the cookie once, then refreshes once so the server renders
 * with it. Best effort: if cookies or Intl are unavailable nothing happens and
 * the page simply shows the connection-based price.
 */
export function TimezoneCookie({ current }: { current: string | null }) {
  const router = useRouter();
  useEffect(() => {
    try {
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (!zone || zone === current) return;
      document.cookie = `gl_tz=${encodeURIComponent(zone)}; path=/; max-age=2592000; samesite=lax`;
      router.refresh();
    } catch {
      /* ignore */
    }
  }, [current, router]);
  return null;
}
