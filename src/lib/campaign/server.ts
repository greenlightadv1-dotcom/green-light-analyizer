import "server-only";

import { createHmac, randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { displayNames } from "@/lib/collab/queries";
import { credentials, validAccessToken } from "@/lib/connect/server";
import { log } from "@/lib/log";
import { siteUrl } from "@/lib/constants/site";
import type { Brief, Collaboration } from "@/lib/types/database";
import {
  campaignTotals,
  codeFromBytes,
  costFromAgreed,
  costFromEscrow,
  creatorRow,
  parseVideoUrl,
  type CampaignTotals,
  type CreatorRow,
  type PostViews,
  type VideoPlatform,
  type ViewStatus,
} from "./report";

/**
 * Campaign report, server side (migration 0059; rules in ./report.ts).
 *
 * Every function here reads with the service role, so callers must have
 * checked first that the viewer owns the brief, is a party to the
 * collaboration, or is an admin (the report page and the collaboration page
 * do). Nothing here takes a profile id from a form.
 */

const TIMEOUT_MS = 8_000;
/** A view count read less than this long ago is shown from the cache. */
const FRESH_MS = 3 * 3_600_000;
/** A platform that could not be read is tried again sooner. */
const RETRY_MS = 15 * 60_000;
const AGREED_STATUSES = ["active", "completed"] as const;

const missingTable = (error: { code?: string } | null) => error?.code === "42P01" || error?.code === "PGRST205";

export function appOrigin(): string {
  return siteUrl();
}

export function appHost(): string | null {
  try {
    return new URL(appOrigin()).hostname;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Tracking links
// ---------------------------------------------------------------------------

type TrackingState =
  | { available: false }
  | { available: true; destination: string | null; updatedAt: string | null };

async function readTracking(briefId: string): Promise<TrackingState> {
  const { data, error } = await createAdminClient()
    .from("campaign_tracking")
    .select("destination_url, updated_at")
    .eq("brief_id", briefId)
    .maybeSingle();
  if (missingTable(error)) return { available: false };
  if (error) {
    log.error("campaign.tracking_read_failed", { error });
    return { available: false };
  }
  return { available: true, destination: data?.destination_url ?? null, updatedAt: data?.updated_at ?? null };
}

/**
 * One tracking code for each agreed creator in the campaign that has none yet.
 * Codes are random; a clash with an existing code is retried.
 */
async function ensureLinks(briefId: string, collabs: Pick<Collaboration, "id" | "creator_id">[]): Promise<void> {
  if (!collabs.length) return;
  const admin = createAdminClient();
  const { data: existing, error } = await admin.from("campaign_links").select("collaboration_id").eq("brief_id", briefId);
  if (error) {
    if (!missingTable(error)) log.error("campaign.links_read_failed", { error });
    return;
  }
  const have = new Set((existing ?? []).map((l) => l.collaboration_id));
  for (const c of collabs) {
    if (have.has(c.id)) continue;
    for (let attempt = 0; attempt < 3; attempt++) {
      const code = codeFromBytes(new Uint8Array(randomBytes(8)));
      const { error: insertError } = await admin
        .from("campaign_links")
        .insert({ code, brief_id: briefId, collaboration_id: c.id, creator_id: c.creator_id });
      if (!insertError) break;
      // 23505 on collaboration_id: another request made it first; on code: try another.
      if (insertError.code === "23505" && /collaboration_id/.test(insertError.message ?? "")) break;
      if (insertError.code !== "23505") {
        log.error("campaign.link_create_failed", { error: insertError });
        break;
      }
    }
  }
}

async function readLinks(briefId: string): Promise<Map<string, { id: string; code: string }>> {
  const { data, error } = await createAdminClient()
    .from("campaign_links")
    .select("id, code, collaboration_id")
    .eq("brief_id", briefId);
  if (error && !missingTable(error)) log.error("campaign.links_read_failed", { error });
  return new Map((data ?? []).map((l) => [l.collaboration_id, { id: l.id, code: l.code }]));
}

async function countClicks(linkIds: string[]): Promise<Map<string, number | null>> {
  const admin = createAdminClient();
  const counts = await Promise.all(
    linkIds.map(async (id) => {
      const { count, error } = await admin
        .from("campaign_link_clicks")
        .select("link_id", { count: "exact", head: true })
        .eq("link_id", id);
      if (error) log.warn("campaign.clicks_count_failed", { error });
      return [id, error ? null : count ?? 0] as const;
    }),
  );
  return new Map(counts);
}

/** Save where a campaign's links lead. The caller has checked the viewer owns the brief. */
export async function saveDestination(briefId: string, destination: string, actorId: string): Promise<"ok" | "unavailable" | "error"> {
  const admin = createAdminClient();
  const { error } = await admin
    .from("campaign_tracking")
    .upsert({ brief_id: briefId, destination_url: destination, updated_by: actorId, updated_at: new Date().toISOString() });
  if (missingTable(error)) return "unavailable";
  if (error) {
    log.error("campaign.destination_save_failed", { error });
    return "error";
  }
  const { data: collabs } = await admin
    .from("collaborations")
    .select("id, creator_id")
    .eq("brief_id", briefId)
    .in("status", [...AGREED_STATUSES]);
  await ensureLinks(briefId, collabs ?? []);
  return "ok";
}

/** The creator's own tracking link for one collaboration, made on first need. */
export async function trackingLinkFor(
  c: Pick<Collaboration, "id" | "brief_id" | "creator_id" | "status">,
): Promise<{ available: false } | { available: true; url: string | null; destination: string | null }> {
  const tracking = await readTracking(c.brief_id);
  if (!tracking.available) return { available: false };
  if (!tracking.destination || !(AGREED_STATUSES as readonly string[]).includes(c.status)) {
    return { available: true, url: null, destination: tracking.destination };
  }
  await ensureLinks(c.brief_id, [c]);
  const link = (await readLinks(c.brief_id)).get(c.id);
  return { available: true, url: link ? `${appOrigin()}/go/${link.code}` : null, destination: tracking.destination };
}

/** For /go/<code>: the link and where it leads, or null (unknown code, no destination, no 0059). */
export async function resolveCode(code: string): Promise<{ linkId: string; destination: string } | null> {
  const admin = createAdminClient();
  const { data: link, error } = await admin.from("campaign_links").select("id, brief_id").eq("code", code).maybeSingle();
  if (error && !missingTable(error)) log.error("campaign.code_lookup_failed", { error });
  if (!link) return null;
  const { data: tracking } = await admin
    .from("campaign_tracking")
    .select("destination_url")
    .eq("brief_id", link.brief_id)
    .maybeSingle();
  return tracking?.destination_url ? { linkId: link.id, destination: tracking.destination_url } : null;
}

/**
 * A visitor for one day: a keyed hash of the day, IP and browser string. The
 * key is the service role key, as for invite addresses (0056), so the hash
 * cannot be recomputed from outside and nothing raw is stored.
 */
export function visitorDay(day: string, ip: string, userAgent: string): string | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return null;
  return createHmac("sha256", key).update(`campaign-click|${day}|${ip}|${userAgent}`).digest("hex").slice(0, 32);
}

export async function recordClick(linkId: string, visitor: string, day: string): Promise<void> {
  const { error } = await createAdminClient()
    .from("campaign_link_clicks")
    .upsert({ link_id: linkId, visitor_day: visitor, day }, { onConflict: "link_id,visitor_day", ignoreDuplicates: true });
  if (error) log.warn("campaign.click_record_failed", { error });
}

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------

type PostInput = { deliverableId: string; url: string; creatorId: string };
type Read = { status: ViewStatus; views: number | null };

function groupByCreator<T extends { creatorId: string }>(items: T[]): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const item of items) out.set(item.creatorId, [...(out.get(item.creatorId) ?? []), item]);
  return out;
}

async function getJson(url: string, init?: RequestInit): Promise<unknown | null> {
  try {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
    if (!response.ok) {
      log.warn("campaign.views_api_failed", { host: new URL(url).host, status: response.status });
      return null;
    }
    return await response.json();
  } catch (error) {
    log.warn("campaign.views_api_failed", { host: new URL(url).host, error });
    return null;
  }
}

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
};

async function connectedIds(creatorIds: string[], platform: "youtube" | "tiktok" | "twitch"): Promise<Map<string, string | null>> {
  if (!creatorIds.length) return new Map();
  const { data } = await createAdminClient()
    .from("oauth_connections")
    .select("creator_id, external_account_id")
    .eq("platform", platform)
    .in("creator_id", creatorIds);
  return new Map((data ?? []).map((r) => [r.creator_id, r.external_account_id ?? null]));
}

/**
 * YouTube: public counts with the API key. A video on a channel other than the
 * creator's connected one is not counted (other_channel). Without a connected
 * channel the public count is used as it is.
 */
async function readYoutube(posts: (PostInput & { videoId: string })[]): Promise<Map<string, Read>> {
  const out = new Map<string, Read>();
  const key = process.env.YOUTUBE_API_KEY;
  const ids = [...new Set(posts.map((p) => p.videoId))];
  const found = new Map<string, { views: number | null; channelId: string | null }>();
  let failed = !key;
  for (let i = 0; key && i < ids.length; i += 50) {
    const batch = ids.slice(i, i + 50);
    const body = (await getJson(
      `https://www.googleapis.com/youtube/v3/videos?part=statistics,snippet&fields=items(id,snippet(channelId),statistics(viewCount))&id=${batch.map(encodeURIComponent).join(",")}&key=${encodeURIComponent(key)}`,
    )) as { items?: { id?: string; snippet?: { channelId?: string }; statistics?: { viewCount?: string } }[] } | null;
    if (!body) {
      failed = true;
      continue;
    }
    for (const item of body.items ?? []) {
      if (item.id) found.set(item.id, { views: num(item.statistics?.viewCount), channelId: item.snippet?.channelId ?? null });
    }
  }
  const channels = await connectedIds([...new Set(posts.map((p) => p.creatorId))], "youtube");
  for (const p of posts) {
    const f = found.get(p.videoId);
    if (!f) out.set(p.deliverableId, { status: failed ? "unavailable" : "not_found", views: null });
    else if (channels.get(p.creatorId) && f.channelId && channels.get(p.creatorId) !== f.channelId) {
      out.set(p.deliverableId, { status: "other_channel", views: null });
    } else if (f.views === null) out.set(p.deliverableId, { status: "unavailable", views: null });
    else out.set(p.deliverableId, { status: "ok", views: f.views });
  }
  return out;
}

/**
 * TikTok: the creator's own connected account (video.list scope). TikTok only
 * returns videos posted by that account, so someone else's video is not_found.
 */
async function readTiktok(posts: (PostInput & { videoId: string })[]): Promise<Map<string, Read>> {
  const out = new Map<string, Read>();
  const creds = credentials("tiktok");
  const byCreator = groupByCreator(posts);
  for (const [creatorId, list] of byCreator) {
    const token = creds ? await validAccessToken(creatorId, "tiktok", creds) : null;
    if (!token) {
      for (const p of list) out.set(p.deliverableId, { status: creds ? "not_connected" : "unavailable", views: null });
      continue;
    }
    const ids = [...new Set(list.map((p) => p.videoId))];
    const views = new Map<string, number | null>();
    let failed = false;
    for (let i = 0; i < ids.length; i += 20) {
      const body = (await getJson("https://open.tiktokapis.com/v2/video/query/?fields=id,view_count", {
        method: "POST",
        headers: { authorization: `Bearer ${token.token}`, "content-type": "application/json" },
        body: JSON.stringify({ filters: { video_ids: ids.slice(i, i + 20) } }),
      })) as { data?: { videos?: { id?: string; view_count?: unknown }[] } } | null;
      if (!body) {
        failed = true;
        continue;
      }
      for (const v of body.data?.videos ?? []) if (v.id) views.set(String(v.id), num(v.view_count));
    }
    for (const p of list) {
      const v = views.get(p.videoId);
      if (v === undefined) out.set(p.deliverableId, { status: failed ? "unavailable" : "not_found", views: null });
      else out.set(p.deliverableId, v === null ? { status: "unavailable", views: null } : { status: "ok", views: v });
    }
  }
  return out;
}

/** Twitch: Helix videos with the creator's own token; a VOD of another channel is other_channel. */
async function readTwitch(posts: (PostInput & { videoId: string })[]): Promise<Map<string, Read>> {
  const out = new Map<string, Read>();
  const creds = credentials("twitch");
  const byCreator = groupByCreator(posts);
  for (const [creatorId, list] of byCreator) {
    const token = creds ? await validAccessToken(creatorId, "twitch", creds) : null;
    if (!creds || !token) {
      for (const p of list) out.set(p.deliverableId, { status: creds ? "not_connected" : "unavailable", views: null });
      continue;
    }
    const ids = [...new Set(list.map((p) => p.videoId))].slice(0, 100);
    const body = (await getJson(`https://api.twitch.tv/helix/videos?${ids.map((id) => `id=${encodeURIComponent(id)}`).join("&")}`, {
      headers: { authorization: `Bearer ${token.token}`, "client-id": creds.clientId },
    })) as { data?: { id?: string; user_id?: string; view_count?: unknown }[] } | null;
    const found = new Map((body?.data ?? []).filter((v) => v.id).map((v) => [String(v.id), v]));
    for (const p of list) {
      const v = found.get(p.videoId);
      if (!v) out.set(p.deliverableId, { status: body ? "not_found" : "unavailable", views: null });
      else if (token.externalId && v.user_id && v.user_id !== token.externalId) out.set(p.deliverableId, { status: "other_channel", views: null });
      else {
        const views = num(v.view_count);
        out.set(p.deliverableId, views === null ? { status: "unavailable", views: null } : { status: "ok", views });
      }
    }
  }
  return out;
}

/** Views for every posted video, from the cache when fresh, otherwise from the platform. */
async function readViews(posts: PostInput[]): Promise<Map<string, PostViews>> {
  const out = new Map<string, PostViews>();
  if (!posts.length) return out;
  const admin = createAdminClient();
  const { data: cached, error } = await admin
    .from("campaign_view_snapshots")
    .select("*")
    .in("deliverable_id", posts.map((p) => p.deliverableId));
  const cacheOn = !missingTable(error);
  if (error && cacheOn) log.warn("campaign.snapshots_read_failed", { error });
  const byId = new Map((cached ?? []).map((s) => [s.deliverable_id, s]));

  const now = Date.now();
  const due: Record<VideoPlatform, (PostInput & { videoId: string })[]> = { youtube: [], tiktok: [], twitch: [] };
  for (const p of posts) {
    const ref = parseVideoUrl(p.url);
    if (!ref) {
      out.set(p.deliverableId, { deliverableId: p.deliverableId, url: p.url, platform: null, status: "unsupported", views: null, fetchedAt: null });
      continue;
    }
    const s = byId.get(p.deliverableId);
    const age = s ? now - Date.parse(s.fetched_at) : Infinity;
    const fresh = s && s.url === p.url && age < (s.status === "unavailable" ? RETRY_MS : FRESH_MS);
    if (s && fresh) {
      out.set(p.deliverableId, { deliverableId: p.deliverableId, url: p.url, platform: ref.platform, status: s.status, views: s.views, fetchedAt: s.fetched_at });
    } else {
      due[ref.platform].push({ ...p, videoId: ref.videoId });
    }
  }

  const [yt, tt, tw] = await Promise.all([
    due.youtube.length ? readYoutube(due.youtube) : new Map<string, Read>(),
    due.tiktok.length ? readTiktok(due.tiktok) : new Map<string, Read>(),
    due.twitch.length ? readTwitch(due.twitch) : new Map<string, Read>(),
  ]);
  const fetchedAt = new Date().toISOString();
  const rows: { deliverable_id: string; url: string; platform: VideoPlatform; status: ViewStatus; views: number | null; fetched_at: string }[] = [];
  for (const [platform, results] of [["youtube", yt], ["tiktok", tt], ["twitch", tw]] as const) {
    for (const p of due[platform]) {
      const r = results.get(p.deliverableId) ?? { status: "unavailable" as const, views: null };
      const previous = byId.get(p.deliverableId);
      // A platform that could not be read just now: keep showing the last good count.
      if (r.status === "unavailable" && previous?.status === "ok" && previous.url === p.url) {
        out.set(p.deliverableId, { deliverableId: p.deliverableId, url: p.url, platform, status: "ok", views: previous.views, fetchedAt: previous.fetched_at });
        continue;
      }
      out.set(p.deliverableId, { deliverableId: p.deliverableId, url: p.url, platform, status: r.status, views: r.views, fetchedAt: r.status === "ok" ? fetchedAt : null });
      rows.push({ deliverable_id: p.deliverableId, url: p.url, platform, status: r.status, views: r.views, fetched_at: fetchedAt });
    }
  }
  if (cacheOn && rows.length) {
    const { error: saveError } = await admin.from("campaign_view_snapshots").upsert(rows);
    if (saveError) log.warn("campaign.snapshots_save_failed", { error: saveError });
  }
  return out;
}

// ---------------------------------------------------------------------------
// The report
// ---------------------------------------------------------------------------

export type CampaignReport = {
  rows: CreatorRow[];
  totals: CampaignTotals;
  tracking: TrackingState;
  origin: string;
  generatedAt: string;
};

async function readPostedLinks(collabIds: string[]): Promise<{ id: string; collaboration_id: string; submission_url: string }[]> {
  if (!collabIds.length) return [];
  const { data, error } = await createAdminClient()
    .from("deliverables")
    .select("id, collaboration_id, submission_url, created_at")
    .in("collaboration_id", collabIds)
    .not("submission_url", "is", null)
    .order("created_at");
  if (error) log.error("campaign.deliverables_read_failed", { error });
  const out: { id: string; collaboration_id: string; submission_url: string }[] = [];
  for (const d of data ?? []) if (d.submission_url) out.push({ id: d.id, collaboration_id: d.collaboration_id, submission_url: d.submission_url });
  return out;
}

/** The newest live (held or released) escrow of each deal room. */
async function readEscrows(chatIds: string[]): Promise<Map<string, { amount_cents: number; company_fee_cents: number }>> {
  const out = new Map<string, { amount_cents: number; company_fee_cents: number }>();
  if (!chatIds.length) return out;
  const { data, error } = await createAdminClient()
    .from("deal_escrows")
    .select("deal_chat_id, amount_cents, company_fee_cents, status, created_at")
    .in("deal_chat_id", chatIds)
    .in("status", ["held", "released"])
    .order("created_at", { ascending: false });
  if (error && !missingTable(error)) log.error("campaign.escrows_read_failed", { error });
  for (const e of data ?? []) {
    if (!out.has(e.deal_chat_id)) out.set(e.deal_chat_id, { amount_cents: Number(e.amount_cents), company_fee_cents: Number(e.company_fee_cents) });
  }
  return out;
}

/** The whole report for one brief. The caller has checked the viewer owns it or is an admin. */
export async function loadCampaignReport(brief: Pick<Brief, "id">): Promise<CampaignReport> {
  const admin = createAdminClient();
  const { data: collabData, error } = await admin
    .from("collaborations")
    .select("*")
    .eq("brief_id", brief.id)
    .in("status", [...AGREED_STATUSES])
    .order("agreed_at", { ascending: true });
  if (error) log.error("campaign.collabs_read_failed", { error });
  const collabs = collabData ?? [];
  const collabIds = collabs.map((c) => c.id);
  const chatIds = collabs.map((c) => c.deal_chat_id).filter((v): v is string => Boolean(v));

  const [deliverables, escrowByChat, names, tracking] = await Promise.all([
    readPostedLinks(collabIds),
    readEscrows(chatIds),
    displayNames(collabs.map((c) => c.creator_id)),
    readTracking(brief.id),
  ]);

  const creatorOf = new Map(collabs.map((c) => [c.id, c.creator_id]));
  const views = await readViews(
    deliverables.map((d) => ({ deliverableId: d.id, url: d.submission_url, creatorId: creatorOf.get(d.collaboration_id) ?? "" })),
  );

  let links = new Map<string, { id: string; code: string }>();
  let clicks = new Map<string, number | null>();
  if (tracking.available) {
    if (tracking.destination) await ensureLinks(brief.id, collabs);
    links = await readLinks(brief.id);
    clicks = await countClicks([...links.values()].map((l) => l.id));
  }

  const rows = collabs.map((c) => {
    const link = links.get(c.id) ?? null;
    const escrow = c.deal_chat_id ? escrowByChat.get(c.deal_chat_id) ?? null : null;
    return creatorRow({
      collaborationId: c.id,
      creatorId: c.creator_id,
      creatorName: names.get(c.creator_id) ?? "—",
      status: c.status,
      posts: deliverables.filter((d) => d.collaboration_id === c.id).map((d) => views.get(d.id)).filter((p): p is PostViews => Boolean(p)),
      clicks: link ? clicks.get(link.id) ?? null : null,
      trackingCode: link?.code ?? null,
      cost: costFromEscrow(escrow) ?? costFromAgreed(c.agreed_amount_usd),
    });
  });

  return { rows, totals: campaignTotals(rows), tracking, origin: appOrigin(), generatedAt: new Date().toISOString() };
}
