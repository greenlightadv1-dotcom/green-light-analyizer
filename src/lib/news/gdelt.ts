/**
 * GDELT DOC 2.0 article search (CLAUDE.md §51): news from every niche, in
 * Arabic and English.
 *
 * Why GDELT: free, no key, and its terms allow commercial use without fee
 * provided the GDELT Project is cited with a link to gdeltproject.org, which
 * every place that shows its headlines does (GDELT_ATTRIBUTION). Google News'
 * RSS, used before, is licensed for personal, non-commercial use only.
 *
 * Only a headline, its link, the publisher's domain, the time GDELT saw it,
 * the topic and the link to the article's own share picture ("socialimage")
 * are stored. No article text or picture is fetched or kept here.
 *
 * GDELT asks for at most one request every 5 seconds per address and answers
 * 429 otherwise (it did so to a shared address on 2026-12-28), so the caller
 * spaces requests and stops a run at the first 429.
 *
 * Pure — tested in news.test.ts.
 */

import { gdeltQuery, titleMatches, type NewsTopic } from "./topics.ts";
import type { NewsItem } from "./sources.ts";

export const GDELT_ENDPOINT = "https://api.gdeltproject.org/api/v2/doc/doc";
export const GDELT_ATTRIBUTION = { name: "The GDELT Project", url: "https://www.gdeltproject.org/" } as const;
// GDELT often takes 10-20 s to answer from a data centre (every request
// timed out at 10 s on 2026-12-28), so a request gets 25 s.
export const GDELT_LIMITS = { maxRecords: 50, keepPerTopic: 12, gapMs: 5_500, timeoutMs: 25_000, titleMax: 300 } as const;

export function gdeltUrl(topic: NewsTopic, timespan = "2d"): string | null {
  const query = gdeltQuery(topic);
  if (!query) return null;
  const params = new URLSearchParams({
    query,
    mode: "ArtList",
    format: "json",
    maxrecords: String(GDELT_LIMITS.maxRecords),
    timespan,
    sort: "datedesc",
  });
  return `${GDELT_ENDPOINT}?${params.toString()}`;
}

/** GDELT's "20261228T131500Z". */
export function parseSeenDate(raw: unknown): Date | null {
  if (typeof raw !== "string") return null;
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(raw);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]));
  // Date.UTC rolls an impossible date over (month 13 becomes January): refuse it instead.
  if (Number.isNaN(d.getTime()) || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3] || d.getUTCHours() !== +m[4]) return null;
  return d;
}

/** A short, stable id for a link (external_id is capped at 200 characters). */
export function linkId(url: string): string {
  let h1 = 0xdeadbeef ^ url.length;
  let h2 = 0x41c6ce57 ^ url.length;
  for (let i = 0; i < url.length; i++) {
    const c = url.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `g${(h2 >>> 0).toString(36)}${(h1 >>> 0).toString(36)}`;
}

function cleanTitle(raw: string): string {
  return raw.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").replace(/\s+([,.!?:;،؟])/g, "$1").trim().slice(0, GDELT_LIMITS.titleMax);
}

/** An https link with a real host, no credentials, no port. */
export function cleanLink(raw: unknown): { url: string; host: string } | null {
  if (typeof raw !== "string" || raw.length > 1000) return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:" || u.username || u.password || u.port || !u.hostname.includes(".")) return null;
    return { url: u.toString(), host: u.hostname.replace(/^www\./, "").slice(0, 120) };
  } catch {
    return null;
  }
}

export type GdeltItem = NewsItem & { publisher: string; image_url: string | null };

type GdeltArticle = { url?: unknown; title?: unknown; seendate?: unknown; domain?: unknown; language?: unknown; socialimage?: unknown };

/**
 * Articles whose own title names the topic, newest first, at most
 * `keepPerTopic`. Anything malformed is dropped; nothing is invented.
 */
export function parseGdelt(json: unknown, termId: string, topic: NewsTopic): GdeltItem[] {
  const list = (json as { articles?: unknown } | null)?.articles;
  if (!Array.isArray(list)) return [];
  const out: GdeltItem[] = [];
  const seen = new Set<string>();
  for (const raw of list as GdeltArticle[]) {
    const link = cleanLink(raw?.url);
    const seenAt = parseSeenDate(raw?.seendate);
    const title = typeof raw?.title === "string" ? cleanTitle(raw.title) : "";
    if (!link || !seenAt || title.length < 8 || !titleMatches(title, topic)) continue;
    const key = title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const lang = typeof raw.language === "string" && /arabic/i.test(raw.language) ? "lang_ar" : "lang_en";
    out.push({
      source_id: "gdelt",
      external_id: linkId(link.url),
      title,
      url: link.url,
      published_at: seenAt.toISOString(),
      tags: [termId, lang],
      publisher: link.host,
      image_url: cleanLink(raw.socialimage)?.url ?? null,
    });
    if (out.length >= GDELT_LIMITS.keepPerTopic) break;
  }
  return out;
}
