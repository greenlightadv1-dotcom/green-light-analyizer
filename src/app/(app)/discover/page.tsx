import type { Metadata } from "next";
import { DiscoverView } from "@/components/views/DiscoverView";
import { requireRole } from "@/lib/auth";
import { listCreatorDirectory } from "@/lib/deals/directory";
import { filterDirectory, hasFreshVerifiedGeo, parseDiscoveryQuery } from "@/lib/discovery";
import { getTaxonomy } from "@/lib/taxonomy-server";
import { representationOf } from "@/lib/company-access-server";
import { T } from "@/components/ui/T";
import { GlassPanel } from "@/components/ui/GlassPanel";
import type { DirectoryRow } from "@/lib/g/recommend";
import type { DiscoverEntry } from "@/components/views/DiscoverView";
import { createClient } from "@/lib/supabase/server";
import { buildRateTable, type RateRow, type RateCardKit } from "@/lib/deals/rate-card";
import { forecastFields, pickOfferKit, type ForecastKit } from "@/lib/deals/offer-forecast";
import { loadVerifiedSet } from "@/lib/verified/server";

export const metadata: Metadata = { title: "Discover creators" };
/**
 * Server actions run inside this route segment's function, and the ones
 * reachable from this page call the model (src/lib/ai/chat.ts), which budgets
 * up to 50s across its attempts. Without this the segment runs on Vercel's
 * default timeout — well under that — so the platform killed the request
 * before the AI budget was anywhere near spent, and the creator got a dead
 * page rather than the rule-based fallback. 60s is the Hobby ceiling.
 */
export const maxDuration = 60;


/**
 * §3: "company: browses/creates offers to creators." Company-only (admin can
 * reach it too, for support/testing) — a creator has nothing to browse here.
 */
export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("company", "admin");
  // 0034: a representative searches creators only when the company granted
  // discovery.view (creator_directory() enforces the same in the database).
  const rep = await representationOf(profile);
  if (rep && !rep.scopes.includes("discovery.view")) {
    return (
      <GlassPanel className="p-6 text-sm text-fg">
        <T k="team.discoveryLocked" vars={{ company: rep.companyName }} />
      </GlassPanel>
    );
  }
  const params = await searchParams;
  const rows = (await listCreatorDirectory()) as unknown as DirectoryRow[];
  const taxonomy = await getTaxonomy();
  const query = parseDiscoveryQuery(params, taxonomy);
  const now = new Date();
  // Filtering, sorting and paging happen here, on the server, over the rows
  // the RPC already authorized; the browser receives one page.
  const { items, total, page, pages } = filterDirectory(rows, query, now, taxonomy);
  const withFreshness = (r: DirectoryRow): DiscoverEntry =>
    ({ ...r, freshVerified: hasFreshVerifiedGeo(r, now) }) as unknown as DiscoverEntry;
  const selectedId = typeof params.creator === "string" ? params.creator : null;
  const selectedRow = selectedId ? rows.find((r) => r.creator_id === selectedId) ?? null : null;

  // The company's own lists (RLS: shortlists are owner-only) and whether the
  // selected creator is already in each. Missing tables (0028 not applied)
  // simply mean no lists.
  let shortlists: { id: string; name: string; hasCreator: boolean }[] | null = null;
  if (profile.role === "company") {
    const supabase = await createClient();
    const { data: lists } = await supabase.from("shortlists").select("id, name").order("name").limit(20);
    const { data: entries } = selectedRow && lists?.length
      ? await supabase.from("shortlist_entries").select("shortlist_id").eq("creator_id", selectedRow.creator_id)
      : { data: [] as { shortlist_id: string }[] };
    const inList = new Set((entries ?? []).map((e) => e.shortlist_id));
    shortlists = (lists ?? []).map((l) => ({ id: l.id, name: l.name, hasCreator: inList.has(l.id) }));
  }

  // Each shown creator's own prices beside the stats prices (0052). Companies
  // read media_kits under 0010's policy; until 0052 is applied the column is
  // missing, the read fails and the cards simply show no price table.
  const shownIds = [...new Set([...items.map((r) => r.creator_id), ...(selectedRow ? [selectedRow.creator_id] : [])])];
  const rates: Record<string, RateRow[]> = {};
  const forecastKits: Record<string, ForecastKit> = {};
  if (shownIds.length) {
    const supabase = await createClient();
    const columns =
      "creator_id, platform, avg_views, engagement_rate, content_category, content_language, declared_top_countries, verified_top_countries, audience_verified, verified_geo_synced_at, subscriber_count, public_follower_count, public_follower_count_at, avg_ccv, recent_median_views, stats_synced_at, youtube_stats_synced_at, rate_card";
    const read = (cols: string) =>
      supabase
        .from("media_kits")
        .select(cols)
        .in("creator_id", shownIds)
        .order("avg_views", { ascending: false, nullsFirst: false })
        .order("platform");
    // declared_follower_count arrives with 0053, the Shorts reach with 0058 and
    // the forecast's view ranges with 0060; until each is applied, go without it.
    const withShorts = `${columns}, declared_follower_count, shorts_median_views`;
    let { data: kits, error } = await read(
      `${withShorts}, recent_views_sample, shorts_views_sample, recent_views_low, recent_views_high, shorts_views_low, shorts_views_high`,
    );
    if (error) ({ data: kits, error } = await read(`${withShorts}, recent_views_sample, shorts_views_sample`));
    if (error) ({ data: kits, error } = await read(withShorts));
    if (error) ({ data: kits, error } = await read(`${columns}, declared_follower_count`));
    if (error) ({ data: kits, error } = await read(columns));
    if (!error) {
      for (const id of shownIds) {
        const rows = (kits ?? []) as unknown as (RateCardKit & ForecastKit & { creator_id: string })[];
        const own = rows.filter((k) => k.creator_id === id);
        rates[id] = buildRateTable(own);
        // The price-and-views forecast (v0.1.0) prices on the same kit the
        // Co-Pilot preview does (buildEvaluationInput).
        const kit = pickOfferKit(own);
        if (kit) forecastKits[id] = forecastFields(kit);
      }
    }
  }

  // "Verified by Green Light" (v0.1.1) for the creators on this page.
  const verifiedIds = await loadVerifiedSet([...items.map((r) => r.creator_id), ...(selectedRow ? [selectedRow.creator_id] : [])]);

  return (
    <DiscoverView
      verifiedIds={[...verifiedIds]}
      rates={rates}
      forecastKits={forecastKits}
      shortlists={shortlists}
      items={items.map(withFreshness)}
      total={total}
      page={page}
      pages={pages}
      query={query}
      selected={selectedRow ? withFreshness(selectedRow) : null}
      directoryEmpty={rows.length === 0}
    />
  );
}
