import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { NEWS_SOURCES, relevantNews } from "./sources";

/** A stored headline as G's chat reads it. */
export type NewsHeadline = { title: string; url: string; published_at: string; source: string; gdelt?: boolean };

/** The name shown for a stored headline: an official feed's name, or a GDELT item's publisher. */
export function sourceName(sourceId: string, publisher: string | null | undefined): string {
  if (sourceId === "gdelt") return publisher || "GDELT";
  return NEWS_SOURCES.find((s) => s.id === sourceId)?.name ?? sourceId;
}

/** Recent stored headlines matching these taxonomy tags (RLS: signed-in read). Empty before 0037. */
export async function newsFor(tags: string[], limit = 8): Promise<NewsHeadline[]> {
  if (!tags.length) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("news_items").select("*").overlaps("tags", tags).order("published_at", { ascending: false }).limit(limit * 2);
  if (error || !data) return [];
  return relevantNews(data, tags).slice(0, limit).map((n) => ({
    title: n.title,
    url: n.url,
    published_at: n.published_at,
    source: sourceName(n.source_id, n.publisher),
    gdelt: n.source_id === "gdelt",
  }));
}

/** A creator's tags for news: their niches (lib/news/interests.ts), plus YouTube platform news when they have a YouTube kit. */
export function newsTagsFor(terms: string[], platforms: string[]): string[] {
  return [...terms, ...(platforms.includes("youtube") ? ["platform_youtube"] : [])];
}

export type StoredHeadline = { id: number; title: string; url: string; publisher: string; published_at: string; term: string; image_url: string | null };

/**
 * Stored headlines in these niches from the last `days` days, newest first,
 * one per title. Service role (the Content Plan and G's suggestions run on the
 * server, scoped by the session's own niches); the headlines are public anyway.
 */
export async function headlinesFor(terms: string[], options: { days?: number; limit?: number; excludeUrls?: Set<string> } = {}): Promise<StoredHeadline[]> {
  if (!terms.length) return [];
  const since = new Date(Date.now() - (options.days ?? 7) * 86_400_000).toISOString();
  const { data, error } = await createAdminClient()
    .from("news_items")
    .select("*")
    .overlaps("tags", terms)
    .gte("published_at", since)
    .order("published_at", { ascending: false })
    .limit(80);
  if (error || !data) return [];
  const wanted = new Set(terms);
  const seen = new Set<string>();
  const out: StoredHeadline[] = [];
  for (const n of data) {
    if (options.excludeUrls?.has(n.url)) continue;
    const key = n.title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: n.id,
      title: n.title,
      url: n.url,
      publisher: sourceName(n.source_id, n.publisher),
      published_at: n.published_at,
      term: (n.tags ?? []).find((t) => wanted.has(t)) ?? terms[0],
      // Before 0069 the column does not exist and this is undefined.
      image_url: n.image_url ?? null,
    });
    if (out.length >= (options.limit ?? 8)) break;
  }
  return out;
}
