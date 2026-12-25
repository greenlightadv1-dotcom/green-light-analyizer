/**
 * Campaign report (owner-requested, 2026-12-25): the pure rules. No I/O and no
 * "server-only", so `node --test` runs them. The server side is
 * lib/campaign/server.ts; the page is /briefs/<id>/report.
 *
 * A campaign is a brief. Each creator in it is one agreed collaboration. For
 * each creator the report shows three numbers, and each one says where it came
 * from, or that it is missing. Nothing here invents a figure.
 *
 *   views          the posted videos' own counts, read from the platform's API
 *   clicks         people who opened the creator's Green Light tracking link
 *   cost per view  what the company pays for that creator ÷ the views counted
 */

import { splitDeal } from "../wallet/money.ts";

// ---------------------------------------------------------------------------
// Posted video links
// ---------------------------------------------------------------------------

export type VideoPlatform = "youtube" | "tiktok" | "twitch";
export type VideoRef = { platform: VideoPlatform; videoId: string };

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

/**
 * Which platform video a posted link points to, or null when the report cannot
 * read its views (another platform, a short link, a profile, not a video).
 * Only https links on the platform's own hosts are read.
 */
export function parseVideoUrl(raw: string | null | undefined): VideoRef | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.toLowerCase().replace(/^(www|m|mobile)\./, "");
  const parts = url.pathname.split("/").filter(Boolean);

  if (host === "youtube.com" || host === "music.youtube.com") {
    let id: string | null = null;
    if (parts[0] === "watch") id = url.searchParams.get("v");
    else if (["shorts", "live", "embed", "v"].includes(parts[0] ?? "")) id = parts[1] ?? null;
    return id && YT_ID.test(id) ? { platform: "youtube", videoId: id } : null;
  }
  if (host === "youtu.be") {
    const id = parts[0] ?? null;
    return id && YT_ID.test(id) ? { platform: "youtube", videoId: id } : null;
  }
  if (host === "tiktok.com") {
    // https://www.tiktok.com/@name/video/7300000000000000000
    const i = parts.indexOf("video");
    const id = i >= 0 ? parts[i + 1] : undefined;
    return id && /^\d{8,25}$/.test(id) ? { platform: "tiktok", videoId: id } : null;
  }
  if (host === "twitch.tv") {
    // https://www.twitch.tv/videos/2000000000
    const id = parts[0] === "videos" ? parts[1] : undefined;
    return id && /^\d{4,20}$/.test(id) ? { platform: "twitch", videoId: id } : null;
  }
  return null;
}

/**
 * How a posted video's count was read. Only "ok" is counted.
 *   unsupported    a link the report cannot read (another platform, a short link)
 *   not_connected  TikTok/Twitch: the creator has not connected that account
 *   not_found      the platform did not return the video (deleted, private, or
 *                  not posted from the creator's own connected account)
 *   other_channel  YouTube: the video is on a channel other than the creator's
 *                  connected one, so its views are not theirs to claim
 *   unavailable    the platform could not be read just now
 */
export type ViewStatus = "ok" | "unsupported" | "not_connected" | "not_found" | "other_channel" | "unavailable";

export type PostViews = {
  deliverableId: string;
  url: string;
  platform: VideoPlatform | null;
  status: ViewStatus;
  views: number | null;
  /** When the count was read from the platform (ISO), for "updated" labels. */
  fetchedAt: string | null;
};

// ---------------------------------------------------------------------------
// Cost
// ---------------------------------------------------------------------------

/**
 * What the company pays for one creator, in cents, and where that comes from.
 *   wallet  the amount the company put into escrow, plus its fee (released or held)
 *   agreed  the agreed amount plus the company fee: agreed, not yet paid through the wallet
 */
export type CostSource = "wallet" | "agreed";
export type Cost = { cents: number; source: CostSource } | null;

export function costFromEscrow(escrow: { amount_cents: number; company_fee_cents: number } | null): Cost {
  if (!escrow || !(escrow.amount_cents > 0)) return null;
  return { cents: escrow.amount_cents + Math.max(0, escrow.company_fee_cents), source: "wallet" };
}

export function costFromAgreed(agreedUsd: number | string | null | undefined): Cost {
  const usd = typeof agreedUsd === "string" ? Number(agreedUsd) : agreedUsd;
  if (typeof usd !== "number" || !Number.isFinite(usd) || usd <= 0) return null;
  return { cents: splitDeal(Math.round(usd * 100)).companyPaysCents, source: "agreed" };
}

/** Cost per view in cents (fractional), or null when either side is missing or views are 0. */
export function costPerViewCents(costCents: number | null | undefined, views: number | null | undefined): number | null {
  if (typeof costCents !== "number" || typeof views !== "number") return null;
  if (!(costCents > 0) || !(views > 0)) return null;
  return costCents / views;
}

/** "$0.0123" — a cost per view needs more decimals than a price. */
export function formatCpv(cents: number | null): string | null {
  if (cents === null || !Number.isFinite(cents)) return null;
  const usd = cents / 100;
  const digits = usd >= 1 ? 2 : usd >= 0.01 ? 3 : 4;
  return `$${usd.toFixed(digits)}`;
}

// ---------------------------------------------------------------------------
// Rows and totals
// ---------------------------------------------------------------------------

export type CreatorRow = {
  collaborationId: string;
  creatorId: string;
  creatorName: string;
  status: string;
  posts: PostViews[];
  /** Sum of the counted posts, or null when none could be counted. */
  views: number | null;
  /** Posts counted / posts with a link. */
  countedPosts: number;
  linkedPosts: number;
  /** null when tracking links are not switched on (no migration) or no link exists yet. */
  clicks: number | null;
  trackingCode: string | null;
  cost: Cost;
  cpvCents: number | null;
};

export function creatorRow(input: {
  collaborationId: string;
  creatorId: string;
  creatorName: string;
  status: string;
  posts: PostViews[];
  clicks: number | null;
  trackingCode: string | null;
  cost: Cost;
}): CreatorRow {
  const counted = input.posts.filter((p) => p.status === "ok" && typeof p.views === "number");
  const views = counted.length ? counted.reduce((s, p) => s + (p.views as number), 0) : null;
  return {
    ...input,
    views,
    countedPosts: counted.length,
    linkedPosts: input.posts.length,
    cpvCents: costPerViewCents(input.cost?.cents, views),
  };
}

export type CampaignTotals = {
  creators: number;
  views: number | null;
  clicks: number | null;
  costCents: number | null;
  /**
   * Total cost of the creators whose views were counted ÷ their views, so a
   * creator with no count does not make the campaign look dearer than it is.
   */
  cpvCents: number | null;
  /** Creators with a cost but no counted views, left out of cpvCents. */
  creatorsWithoutViews: number;
};

export function campaignTotals(rows: CreatorRow[]): CampaignTotals {
  const sum = (values: (number | null)[]) => {
    const known = values.filter((v): v is number => typeof v === "number");
    return known.length ? known.reduce((s, v) => s + v, 0) : null;
  };
  const withViews = rows.filter((r) => typeof r.views === "number" && r.views > 0 && r.cost);
  const cpvCost = withViews.reduce((s, r) => s + (r.cost as { cents: number }).cents, 0);
  const cpvViews = withViews.reduce((s, r) => s + (r.views as number), 0);
  return {
    creators: rows.length,
    views: sum(rows.map((r) => r.views)),
    clicks: sum(rows.map((r) => r.clicks)),
    costCents: sum(rows.map((r) => r.cost?.cents ?? null)),
    cpvCents: costPerViewCents(cpvCost, cpvViews),
    creatorsWithoutViews: rows.filter((r) => r.cost && !(typeof r.views === "number" && r.views > 0)).length,
  };
}

// ---------------------------------------------------------------------------
// Tracking links
// ---------------------------------------------------------------------------

/** Characters of a tracking code: lowercase letters and digits, no 0/o/1/l. */
export const CODE_ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";
export const CODE_LENGTH = 8;
export const CODE_PATTERN = /^[a-z0-9]{6,16}$/;

/** A tracking code from random bytes (crypto.getRandomValues in the caller). */
export function codeFromBytes(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < CODE_LENGTH; i++) out += CODE_ALPHABET[(bytes[i] ?? 0) % CODE_ALPHABET.length];
  return out;
}

export function trackingPath(code: string): string {
  return `/go/${code}`;
}

/**
 * Where a campaign's links send people: the company's own https page. Refuses
 * anything else, including a link back into Green Light's tracking links.
 * Returns the normalised URL, or null.
 */
export function cleanDestination(raw: unknown, appHost?: string | null): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value || value.length > 500) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !url.hostname.includes(".") || url.username || url.password) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const own = appHost?.toLowerCase().replace(/^www\./, "") ?? null;
  if (own && host === own && url.pathname.startsWith("/go/")) return null;
  return url.toString();
}

/**
 * Link previews and crawlers open links too (WhatsApp, Discord, X, search
 * engines). They are redirected like anyone else but not counted as clicks.
 */
const BOT_UA = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|skype|embedly|vkshare|quora link|pinterest|bitly|curl|wget|python|java\/|go-http|okhttp|axios|node-fetch|headless|lighthouse|monitor/i;

export function isCountableVisit(userAgent: string | null | undefined, method: string): boolean {
  if (method !== "GET") return false;
  if (!userAgent || userAgent.length < 10) return false;
  return !BOT_UA.test(userAgent);
}

/** The UTC day a click is counted under, "2026-12-25". One person counts once per link per day. */
export function clickDay(now: Date): string {
  return now.toISOString().slice(0, 10);
}
