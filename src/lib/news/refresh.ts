import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { NEWS_LIMITS, NEWS_SOURCES, parseRss, parseSteam, sourceUrl, type NewsItem } from "./sources";
import { GDELT_LIMITS, gdeltUrl, parseGdelt, type GdeltItem } from "./gdelt";
import { topicFor } from "./topics";
import { allCreatorInterests } from "./interests";

/**
 * The daily news refresh (0037, 0065; CLAUDE.md §51), run by Vercel Cron
 * (vercel.json) or by an admin at /admin/news.
 *
 * 1. Every allow-listed official feed, once (YouTube blog, Steam developers).
 * 2. GDELT, once per niche that at least one active creator follows, the
 *    niches fetched longest ago first, one request every 5.5 seconds, until
 *    the time budget is spent or GDELT answers 429 (then the run stops: the
 *    rest are fetched first next time).
 *
 * Polite: a 10-second timeout for feeds and 25 seconds for GDELT, an identifying User-Agent, sequential. A
 * failing source is logged and skipped; nothing is invented to fill it.
 * Sends no notification. Items older than 60 days are deleted.
 */

export type RefreshResult = { source: string; stored: number; error: string | null };

const USER_AGENT = "GreenLightNews/1.0 (+https://www.greenlightadvs.com)";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function store(items: (NewsItem | GdeltItem)[]): Promise<string | null> {
  if (!items.length) return null;
  const now = new Date().toISOString();
  const admin = createAdminClient();
  const { error } = await admin.from("news_items").upsert(items.map((i) => ({ ...i, retrieved_at: now })), { onConflict: "source_id,external_id" });
  if (!error) return null;
  // Before 0069 news_items has no image_url column: store without it.
  if (error.code === "42703" || error.code === "PGRST204") {
    const noImage = items.map((i) => {
      const { image_url: _image, ...rest } = i as GdeltItem;
      void _image;
      return { ...rest, retrieved_at: now };
    });
    const { error: again } = await admin.from("news_items").upsert(noImage, { onConflict: "source_id,external_id" });
    if (!again) return null;
  }
  // Before 0065 news_items has no publisher column either: store without it.
  if (error.code === "42703" || error.code === "PGRST204") {
    const bare = items.map((i) => ({ source_id: i.source_id, external_id: i.external_id, title: i.title, url: i.url, published_at: i.published_at, tags: i.tags, retrieved_at: now }));
    const { error: again } = await admin.from("news_items").upsert(bare, { onConflict: "source_id,external_id" });
    if (!again) return null;
  }
  return "store failed";
}

async function refreshOfficial(results: RefreshResult[]): Promise<void> {
  for (const source of NEWS_SOURCES) {
    let items: NewsItem[] = [];
    try {
      const res = await fetch(sourceUrl(source), {
        signal: AbortSignal.timeout(10_000),
        headers: { "user-agent": USER_AGENT, accept: source.kind === "rss" ? "application/rss+xml, application/xml" : "application/json" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      items = source.kind === "rss" ? parseRss(source, (await res.text()).slice(0, 2_000_000)) : parseSteam(source, await res.json());
    } catch (e) {
      const error = e instanceof Error ? e.message.slice(0, 120) : "fetch failed";
      log.warn("news.source_failed", { source: source.id, error });
      results.push({ source: source.id, stored: 0, error });
      continue;
    }
    const failed = await store(items);
    if (failed) log.error("news.store_failed", { source: source.id });
    results.push({ source: source.id, stored: failed ? 0 : items.length, error: failed });
  }
}

/** The niches to fetch, the ones fetched longest ago (or never) first. */
async function gdeltOrder(): Promise<{ id: string; label: string | null }[]> {
  const interests = await allCreatorInterests();
  const counts = new Map<string, number>();
  for (const terms of interests.values()) for (const t of terms) counts.set(t, (counts.get(t) ?? 0) + 1);
  if (!counts.size) return [];
  const admin = createAdminClient();
  const ids = [...counts.keys()];
  const [{ data: labels }, { data: recent }] = await Promise.all([
    admin.from("taxonomy_terms").select("id, label_en").in("id", ids),
    admin
      .from("news_items")
      .select("tags, retrieved_at")
      .eq("source_id", "gdelt")
      .gte("retrieved_at", new Date(Date.now() - 7 * 86_400_000).toISOString())
      .order("retrieved_at", { ascending: false })
      .limit(1000),
  ]);
  const last = new Map<string, number>();
  for (const r of recent ?? []) {
    const t = Date.parse(r.retrieved_at);
    for (const tag of r.tags ?? []) if (!last.has(tag)) last.set(tag, t);
  }
  const labelOf = new Map((labels ?? []).map((l) => [l.id, l.label_en ?? null]));
  return ids
    .sort((a, b) => (last.get(a) ?? 0) - (last.get(b) ?? 0) || (counts.get(b) ?? 0) - (counts.get(a) ?? 0))
    .map((id) => ({ id, label: labelOf.get(id) ?? null }));
}

async function refreshGdelt(results: RefreshResult[], deadlineAt: number): Promise<void> {
  let order: { id: string; label: string | null }[];
  try {
    order = await gdeltOrder();
  } catch (e) {
    log.error("news.gdelt_order_failed", { error: e instanceof Error ? e.message.slice(0, 120) : "failed" });
    return;
  }
  let first = true;
  for (const term of order) {
    const topic = topicFor(term.id, term.label);
    const url = topic ? gdeltUrl(topic) : null;
    if (!topic || !url) continue;
    const wait = first ? 0 : GDELT_LIMITS.gapMs;
    if (Date.now() + wait + GDELT_LIMITS.timeoutMs + 2_000 > deadlineAt) break;
    if (wait) await sleep(wait);
    first = false;
    let items: GdeltItem[] = [];
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(GDELT_LIMITS.timeoutMs), headers: { "user-agent": USER_AGENT, accept: "application/json" } });
      if (res.status === 429) {
        log.warn("news.gdelt_rate_limited", { term: term.id });
        results.push({ source: `gdelt:${term.id}`, stored: 0, error: "HTTP 429" });
        break;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = (await res.text()).slice(0, 2_000_000);
      // GDELT answers a refused query with a plain-text message, not JSON.
      items = text.trimStart().startsWith("{") ? parseGdelt(JSON.parse(text), term.id, topic) : [];
    } catch (e) {
      const error = e instanceof Error ? e.message.slice(0, 120) : "fetch failed";
      log.warn("news.source_failed", { source: "gdelt", term: term.id, error });
      results.push({ source: `gdelt:${term.id}`, stored: 0, error });
      continue;
    }
    const failed = await store(items);
    if (failed) log.error("news.store_failed", { source: "gdelt", term: term.id });
    results.push({ source: `gdelt:${term.id}`, stored: failed ? 0 : items.length, error: failed });
  }
}

export async function refreshNews(options: { deadlineAt?: number } = {}): Promise<RefreshResult[]> {
  const deadlineAt = options.deadlineAt ?? Date.now() + 50_000;
  const results: RefreshResult[] = [];
  await refreshOfficial(results);
  await refreshGdelt(results, deadlineAt);
  const cutoff = new Date(Date.now() - NEWS_LIMITS.retentionDays * 86_400_000).toISOString();
  await createAdminClient().from("news_items").delete().lt("published_at", cutoff);
  return results;
}
