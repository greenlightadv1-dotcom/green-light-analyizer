import type { Platform } from "@/lib/types/database";

/** A YouTube channel id: "UC" + 22 url-safe chars. */
const CHANNEL_ID = /^UC[\w-]{20,}$/;

export function isYoutubeChannelId(value: string | null | undefined): boolean {
  return !!value && CHANNEL_ID.test(value.trim());
}

/**
 * Accept a pasted platform link just as readily as a bare handle — pasting a
 * profile URL is easier than knowing to strip it down (owner request). Returns
 * the stored handle: a bare handle for most platforms, or, for a YouTube
 * /channel/UC… link, the channel id itself (youtubeChannelRef then syncs by id
 * with no further lookup). A plain handle the creator typed is returned as-is.
 */
export function parsePlatformHandle(platform: Platform, raw: string): string {
  const value = (raw ?? "").trim();
  if (!value) return "";

  // Treat it as a URL only if it actually looks like one; a typed "@name" or
  // "name" is left exactly as the creator wrote it.
  const looksLikeUrl = /^https?:\/\//i.test(value) || /^(www\.)?[a-z0-9-]+\.[a-z]{2,}\//i.test(value);
  if (!looksLikeUrl) return value;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return value;
  }
  const host = url.hostname.replace(/^www\./i, "").toLowerCase();
  const segs = url.pathname.split("/").filter(Boolean).map((s) => decodeURIComponent(s));
  const first = segs[0] ?? "";

  if (host.endsWith("youtube.com") || host === "youtu.be") {
    if (first.startsWith("@")) return first;
    if (first === "channel" && segs[1]) return segs[1]; // UC… channel id
    if ((first === "c" || first === "user") && segs[1]) return segs[1];
    if (first) return first.startsWith("@") ? first : `@${first}`;
    return value;
  }
  if (host.endsWith("tiktok.com")) {
    return first.startsWith("@") ? first : first ? `@${first}` : value;
  }
  // twitch.tv, kick.com, instagram.com, x.com … → the first path segment.
  return first || value;
}
