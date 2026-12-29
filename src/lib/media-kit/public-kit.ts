/**
 * The full public media kit at /p/<slug> (CLAUDE.md §55): the shape that
 * creator_public_media_kit (0070) returns, read defensively, and the small
 * pure helpers the page needs. Nothing here reads the database.
 *
 * Pure — tested in public-kit.test.ts.
 */

import { maskSensitiveData } from "../mask.ts";

export type KitCountry = { country: string; pct: number };

export type KitPlatform = {
  platform: string;
  handle: string | null;
  followers: number | null;
  /** Typed by the creator, shown only when no number came from the account. */
  followersDeclared: number | null;
  /** Followers gained in about 30 days, and the count it started from. */
  growth30d: number | null;
  growthBase: number | null;
  medianViews: number | null;
  viewsLow: number | null;
  viewsHigh: number | null;
  shortsMedianViews: number | null;
  shortsLow: number | null;
  shortsHigh: number | null;
  avgViewsDeclared: number | null;
  avgLiveViewers: number | null;
  engagementRate: number | null;
  mediaCount: number | null;
  syncedAt: string | null;
  topCountries: KitCountry[];
};

export type KitVideo = { id: string; title: string; views: number | null; likes: number | null; publishedAt: string | null };

export type KitContent = { niche: string | null; subNiches: string[]; formats: string[]; language: string | null; audience: string | null };

export type PublicKit = {
  platforms: KitPlatform[];
  topVideos: KitVideo[];
  recentVideos: KitVideo[];
  content: KitContent | null;
  /** The numbers were held back: only signed-in companies, admins and the creator see them (0071). */
  locked: boolean;
  /** When locked: whether the creator has an audience section, shown closed. */
  hasAudience: boolean;
};

export const EMPTY_KIT: PublicKit = { platforms: [], topVideos: [], recentVideos: [], content: null, locked: false, hasAudience: false };

/**
 * Who is looking at /p/<slug>. Only an active company, an admin or the
 * creator themselves see the real numbers; the same rule as
 * creator_public_media_kit (0071) and private.is_company().
 */
export type KitViewer = "guest" | "member" | "company" | "owner";

export function kitViewer(input: { signedIn: boolean; role?: string | null; accountStatus?: string | null; banned?: boolean; isOwner?: boolean }): KitViewer {
  if (!input.signedIn) return "guest";
  if (input.isOwner) return "owner";
  if (input.role === "admin") return "company";
  if (input.role === "company" && (input.accountStatus ?? "active") === "active" && !input.banned) return "company";
  return "member";
}

export const seesNumbers = (v: KitViewer): boolean => v === "company" || v === "owner";

/**
 * The kit with every number taken out, for anyone outside Green Light. Runs
 * on the server, so the figures never reach the browser, even before 0071
 * makes the database do the same.
 */
export function lockKit(kit: PublicKit): PublicKit {
  const hasAudience = kit.hasAudience || kit.platforms.some((p) => p.topCountries.length > 0);
  const bare = (v: KitVideo): KitVideo => ({ ...v, views: null, likes: null });
  return {
    platforms: kit.platforms.map((p) => ({
      platform: p.platform,
      handle: p.handle,
      followers: null,
      followersDeclared: null,
      growth30d: null,
      growthBase: null,
      medianViews: null,
      viewsLow: null,
      viewsHigh: null,
      shortsMedianViews: null,
      shortsLow: null,
      shortsHigh: null,
      avgViewsDeclared: null,
      avgLiveViewers: null,
      engagementRate: null,
      mediaCount: null,
      syncedAt: null,
      topCountries: [],
    })),
    topVideos: kit.topVideos.map(bare),
    recentVideos: kit.recentVideos.map(bare),
    content: kit.content ? { ...kit.content, audience: null } : null,
    locked: true,
    hasAudience,
  };
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
const str = (v: unknown, max = 300): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
/**
 * A list of short labels. The channel profile is written by a model and has
 * stored a whole list as one string ('shorts","long-form gameplay",...'), so
 * such a string is split back into its items, quotes stripped, duplicates and
 * empties dropped.
 */
const strList = (v: unknown, max = 8): string[] => {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const raw of v) {
    if (typeof raw !== "string") continue;
    for (const piece of raw.split(/"\s*,\s*"|\s*[|;]\s*/)) {
      const item = piece.replace(/^[\s"'[\]]+|[\s"'[\]]+$/g, "").replace(/\s+/g, " ").slice(0, 60);
      if (item.length >= 2 && !out.some((o) => o.toLowerCase() === item.toLowerCase())) out.push(item);
      if (out.length >= max) return out;
    }
  }
  return out;
};

/** A video title without its trailing hashtags, for display; the title itself when it is only hashtags. */
export function cleanVideoTitle(title: string): string {
  const bare = title.replace(/(^|\s)#[^\s#]+/g, " ").replace(/\s{2,}/g, " ").trim();
  return bare || title.trim();
}

/** A YouTube video id: 11 characters of [A-Za-z0-9_-]. Anything else is dropped. */
export const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

function countries(v: unknown): KitCountry[] {
  if (!Array.isArray(v)) return [];
  const out: KitCountry[] = [];
  for (const raw of v) {
    const r = raw as { country?: unknown; pct?: unknown } | null;
    const country = typeof r?.country === "string" && /^[A-Z]{2}$/.test(r.country) ? r.country : null;
    const pct = num(r?.pct);
    if (country && pct !== null && pct > 0 && pct <= 100) out.push({ country, pct });
    if (out.length >= 5) break;
  }
  return out;
}

function videos(v: unknown): KitVideo[] {
  if (!Array.isArray(v)) return [];
  const out: KitVideo[] = [];
  for (const raw of v) {
    const r = raw as Record<string, unknown> | null;
    const id = typeof r?.id === "string" && YOUTUBE_ID.test(r.id) ? r.id : null;
    if (!id) continue;
    out.push({ id, title: str(r?.title, 200) ?? "", views: num(r?.views), likes: num(r?.likes), publishedAt: str(r?.published_at, 40) });
    if (out.length >= 6) break;
  }
  return out;
}

/** The RPC's JSON, field by field; anything malformed is left out, never guessed. */
export function parsePublicKit(json: unknown): PublicKit {
  const j = (json ?? {}) as Record<string, unknown>;
  const platforms: KitPlatform[] = Array.isArray(j.platforms)
    ? (j.platforms as Record<string, unknown>[]).flatMap((p) => {
        const platform = str(p?.platform, 20);
        if (!platform) return [];
        return [{
          platform,
          handle: str(p.handle, 100),
          followers: num(p.followers),
          followersDeclared: num(p.followers_declared),
          growth30d: num(p.growth_30d),
          growthBase: num(p.growth_base),
          medianViews: num(p.median_views),
          viewsLow: num(p.views_low),
          viewsHigh: num(p.views_high),
          shortsMedianViews: num(p.shorts_median_views),
          shortsLow: num(p.shorts_low),
          shortsHigh: num(p.shorts_high),
          avgViewsDeclared: num(p.avg_views_declared),
          avgLiveViewers: num(p.avg_live_viewers),
          engagementRate: num(p.engagement_rate),
          mediaCount: num(p.media_count),
          syncedAt: str(p.synced_at, 40),
          topCountries: countries(p.top_countries),
        }];
      })
    : [];
  const c = j.content as Record<string, unknown> | null | undefined;
  const content: KitContent | null = c && typeof c === "object"
    ? { niche: str(c.niche, 120), subNiches: strList(c.sub_niches), formats: strList(c.formats), language: str(c.language, 60), audience: str(c.audience, 300) }
    : null;
  const hasContent = !!content && !!(content.niche || content.subNiches.length || content.formats.length || content.language || content.audience);
  return {
    platforms,
    topVideos: videos(j.top_videos),
    recentVideos: videos(j.recent_videos),
    content: hasContent ? content : null,
    locked: j.locked === true,
    hasAudience: j.has_audience === true,
  };
}

/**
 * A bio with every phone number, email address and messaging link taken out
 * (the public page never carries contact details: companies reach creators
 * through Green Light). Uses the platform's own masking rules, then removes
 * the placeholders and tidies the spaces they leave.
 */
export function stripContact(text: string | null | undefined): string {
  if (!text) return "";
  return maskSensitiveData(text)
    .maskedText.replace(/\[locked:[^\]]*\]/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+([,.!?،؟:;])/g, "$1")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Followers gained in ~30 days as a percentage of where they started, one decimal, or null. */
export function growthPct(p: Pick<KitPlatform, "growth30d" | "growthBase">): number | null {
  if (p.growth30d === null || !p.growthBase || p.growthBase <= 0) return null;
  return Math.round((p.growth30d / p.growthBase) * 1000) / 10;
}

/** The headline numbers: total followers across platforms and the best typical views. */
export function kitTotals(kit: PublicKit): { followers: number; bestViews: number | null; platforms: number } {
  const followers = kit.platforms.reduce((s, p) => s + (p.followers ?? 0), 0);
  const views = kit.platforms.flatMap((p) => [p.medianViews, p.shortsMedianViews]).filter((v): v is number => v !== null && v > 0);
  return { followers, bestViews: views.length ? Math.max(...views) : null, platforms: kit.platforms.length };
}

/** 1.2K / 3.4M style, in Latin digits so it reads the same in every language. */
export function compact(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  const abs = Math.abs(n);
  const fmt = (v: number, unit: string) => `${(Math.round(v * 10) / 10).toString().replace(/\.0$/, "")}${unit}`;
  if (abs >= 1_000_000_000) return fmt(n / 1_000_000_000, "B");
  if (abs >= 1_000_000) return fmt(n / 1_000_000, "M");
  if (abs >= 10_000) return fmt(n / 1_000, "K");
  return Math.round(n).toLocaleString("en-US");
}

/** The video's own YouTube thumbnail and watch link (no embed: the page's frame policy allows none). */
export function youtubeThumb(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}
export function youtubeWatch(id: string): string {
  return `https://www.youtube.com/watch?v=${id}`;
}

/** 🇪🇬 from "EG". */
export function flagOf(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return "";
  return String.fromCodePoint(...[...code].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}
