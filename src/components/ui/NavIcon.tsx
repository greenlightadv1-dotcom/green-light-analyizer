/**
 * Small line icons, one per destination, drawn as plain SVG paths (the app has
 * no icon library). Keyed by the page's href, so the menu, the home shortcuts
 * and any future list name an icon by the page it points at and cannot drift
 * apart. Decorative only: the label always sits next to it, so the icon is
 * hidden from assistive technology.
 */
const PATHS: Record<string, string> = {
  "/dashboard": "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  "/onboarding": "M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h9",
  "/inbox": "M3 13l3-8h12l3 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM3 13h5l1 3h6l1-3h5",
  "/discover": "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
  "/opportunities": "M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.3l6.1-.7z",
  "/briefs": "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  "/shortlists": "M6 3h12v18l-6-4-6 4z",
  "/collaborations": "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-3 3-5 6-5s6 2 6 5M14 15.5c3 0 8 1.5 8 4.5",
  "/analyzer": "M4 20V10M10 20V4M16 20v-7M22 20H2",
  "/know-your-worth": "M5 3h14v18H5zM8 7h8M8 11h2M12 11h2M16 11h0M8 15h2M12 15h2M8 18h2M12 18h4M16 14v4",
  "/media-kit": "M3 6h18v12H3zM8 11a2 2 0 1 0 0-.01M5.5 16c.5-1.5 4.5-1.5 5 0M14 10h4M14 14h4",
  "/portfolio": "M4 8h16v11H4zM9 8V5h6v3M4 13h16",
  "/content-plan": "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  "/g-room": "M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3zM12 7v3M10.5 8.5h3",
  "/my-style": "M12 3a9 9 0 1 0 0 18c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4A4.6 4.6 0 0 0 21 9.8C21 6 17 3 12 3zM7.5 12a1 1 0 1 0 0-.01M10 7.5a1 1 0 1 0 0-.01M15 7.5a1 1 0 1 0 0-.01",
  "/content": "M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z",
  "/team": "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-3 3-5 6-5s6 2 6 5M14 15.5c3 0 8 1.5 8 4.5",
  "/pricing": "M12 3v18M16 7.5C16 6 14.2 5 12 5S8 6 8 7.5 9.5 10 12 10.5s4 1.5 4 3S14.2 17 12 17s-4-1-4-2.5",
  "/support": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM5.6 5.6l3.2 3.2M15.2 15.2l3.2 3.2M18.4 5.6l-3.2 3.2M8.8 15.2l-3.2 3.2",
  "/wallet": "M3 7h15a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7l11-3v3M16 13.5h.01",
  "/subscription": "M4 7h16v12H4zM4 11h16M8 15h3M7 3l5 4 5-4",
  "/download": "M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM12 7v7M9.5 11.5 12 14l2.5-2.5M11 18h2",
  "/admin/wallet": "M3 7h15a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7l11-3v3M16 13.5h.01",
  "/settings": "M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M6 15v4",
  "/admin/users": "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6",
  "/admin/requests": "M4 4h16v12H8l-4 4zM8 9h8M8 12h5",
  "/admin/verification": "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5",
  "/admin/violations": "M5 21V4M5 4h11l-2 4 2 4H5",
  "/admin/relays": "M4 12h13M13 6l6 6-6 6",
  "/admin/replies": "M9 14 4 9l5-5M4 9h10a6 6 0 0 1 6 6v4",
  "/admin/taxonomy": "M3 12V4h8l10 10-8 8zM7.5 8.5h.01",
  "/admin/news": "M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M8 9h5M8 13h5",
  "/admin/broadcast": "M4 10v4l10 4V6zM18 9a4 4 0 0 1 0 6",
  "/admin/promo-codes": "M3 9V6h18v3a2 2 0 0 0 0 6v3H3v-3a2 2 0 0 0 0-6zM9 9v6",
  "/admin/system": "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12h2M3 12h2M12 3v2M12 19v2",
};

/** Fallback for a page with no icon yet: a plain dot, never a blank gap. */
const DEFAULT_PATH = "M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z";

/** True when `href` has its own icon (used by tests). */
export function hasNavIcon(href: string): boolean {
  return href in PATHS;
}

export function NavIcon({ href, className = "h-[18px] w-[18px]" }: { href: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      aria-hidden
      focusable="false"
    >
      <path d={PATHS[href] ?? DEFAULT_PATH} />
    </svg>
  );
}
