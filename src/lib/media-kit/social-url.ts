/**
 * Profile social handles: accept a pasted link as readily as a handle on save,
 * and turn the stored value back into a real link for display. Pure.
 */
export type SocialKey = "youtube" | "instagram" | "tiktok" | "x" | "twitch";

const HANDLE = /^[\w.-]{1,100}$/;
const CHANNEL_ID = /^UC[\w-]{20,}$/;

/** The stored value for a typed handle or a pasted profile link (links reduce to the handle). */
export function normalizeSocial(key: SocialKey, raw: string): string {
  const value = (raw ?? "").trim();
  if (!value) return "";
  const looksLikeUrl = /^https?:\/\//i.test(value) || /^(www\.|m\.)?[a-z0-9-]+\.[a-z]{2,}\//i.test(value);
  if (!looksLikeUrl) return value;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return value;
  }
  const segs = url.pathname.split("/").filter(Boolean).map((s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  });
  const first = segs[0] ?? "";
  if (key === "youtube") {
    if (first === "channel" && segs[1]) return segs[1];
    if ((first === "c" || first === "user") && segs[1]) return segs[1];
    return first || value;
  }
  return first || value;
}

/** The public link for a stored value, or null when it is not a safe handle or https link. */
export function socialUrl(key: SocialKey, stored: string | null | undefined): string | null {
  const value = (stored ?? "").trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" ? url.toString() : null;
    } catch {
      return null;
    }
  }
  const handle = value.replace(/^@/, "");
  if (!HANDLE.test(handle)) return null;
  switch (key) {
    case "youtube":
      return CHANNEL_ID.test(handle) ? `https://www.youtube.com/channel/${handle}` : `https://www.youtube.com/@${handle}`;
    case "instagram":
      return `https://www.instagram.com/${handle}`;
    case "tiktok":
      return `https://www.tiktok.com/@${handle}`;
    case "x":
      return `https://x.com/${handle}`;
    case "twitch":
      return `https://www.twitch.tv/${handle}`;
  }
}
