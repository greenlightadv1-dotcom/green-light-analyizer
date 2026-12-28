"use client";

import Link from "next/link";
import { useState } from "react";
import { Pagination } from "@/components/ui/Pagination";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { CountryShareList } from "@/components/media-kit/CountryShareList";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { ProvenanceBadge } from "@/components/g/ProvenanceBadge";
import { directoryReachProvenance } from "@/lib/g/provenance";
import { emitG } from "@/components/g/events";
import { SaveToShortlist } from "@/components/shortlists/SaveToShortlist";
import { useTranslation } from "@/components/LocaleProvider";
import { OfferPanel } from "@/app/(app)/discover/OfferPanel";
import type { ForecastKit } from "@/lib/deals/offer-forecast";
import { PLATFORM_LABELS } from "@/lib/media-kit/platforms";
import { DISCOVERY_SORTS, type DiscoveryQuery } from "@/lib/discovery";
import { knownCategories, knownGames, termsOf } from "@/lib/taxonomy";
import { useTaxonomy } from "@/components/TaxonomyProvider";
import type { CountryShare, CreatorDirectoryEntry, Platform } from "@/lib/types/database";
import type { RateRow } from "@/lib/deals/rate-card";
import { VerifiedBadge } from "@/components/verified/VerifiedBadge";

const INPUT =
  "h-10 w-full rounded-control border border-line-strong bg-surface px-3 text-sm text-fg placeholder:text-fg-subtle focus:border-forest focus:ring-3 focus:ring-brand-green/30 focus:outline-none dark:focus:border-brand-green";

function compact(n: number, locale: string) {
  return new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

export type DiscoverEntry = CreatorDirectoryEntry & { freshVerified: boolean };

function usd(n: number) {
  return `$${n.toLocaleString("en-US")}`;
}

/**
 * The creator's own price beside the price their stats give, per platform and
 * deliverable (0052). The price that counts is the creator's, unless the stats
 * price is higher (lib/deals/rate-card.ts). Folded by default so the card stays
 * short.
 */
function RateTable({ rows }: { rows: RateRow[] }) {
  const { t } = useTranslation();
  const platforms = [...new Set(rows.map((r) => r.platform))];
  return (
    <details className="mt-4 border-t border-fg/8 pt-4">
      <summary className="cursor-pointer text-sm font-semibold text-fg">{t("rateCard.companyTitle")}</summary>
      <p className="mt-2 text-xs leading-relaxed text-fg-muted">{t("rateCard.companyIntro")}</p>
      {rows.length === 0 ? (
        <p className="mt-2 text-xs text-fg-muted">{t("rateCard.none")}</p>
      ) : (
        platforms.map((platform) => (
          <div key={platform} className="mt-3 overflow-x-auto">
            <p className="mb-1 text-xs font-semibold text-fg-secondary">{PLATFORM_LABELS[platform as Platform] ?? platform}</p>
            <table className="w-full min-w-[420px] text-start text-xs">
              <thead className="text-fg-muted">
                <tr>
                  <th className="py-1 text-start font-medium">{t("rateCard.colType")}</th>
                  <th className="py-1 text-start font-medium">{t("rateCard.colStats")}</th>
                  <th className="py-1 text-start font-medium">{t("rateCard.colCreator")}</th>
                  <th className="py-1 text-start font-medium">{t("rateCard.colPrice")}</th>
                </tr>
              </thead>
              <tbody className="text-fg tabular-nums">
                {rows
                  .filter((r) => r.platform === platform)
                  .map((r) => (
                    <tr key={r.type} className="border-t border-fg/6">
                      <td className="py-1.5">{t(`authPages.offer.types.${r.type}`)}</td>
                      <td className="py-1.5">{r.statsUsd !== null ? usd(r.statsUsd) : "—"}</td>
                      <td className="py-1.5">{r.creatorUsd !== null ? usd(r.creatorUsd) : t("rateCard.notSet")}</td>
                      <td className="py-1.5">
                        <span className="font-semibold">{usd(r.priceUsd)}</span>{" "}
                        <span className="text-fg-muted">
                          ({t(r.basis === "stats" ? "rateCard.basisStats" : "rateCard.basisCreator")})
                        </span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ))
      )}
    </details>
  );
}

/**
 * Company-facing Creator Discovery (feature 8). The server filtered, sorted
 * and paginated the authorized creator_directory() rows; this renders one
 * page. Every figure carries its provenance: reach, engagement and rates are
 * what the creator disclosed; geography is "verified" only when it came from
 * a connected analytics account within the last 30 days.
 */
export function DiscoverView({
  items,
  total,
  page,
  pages,
  query,
  selected,
  directoryEmpty,
  shortlists = null,
  rates = {},
  forecastKits = {},
  verifiedIds = [],
}: {
  /** Creators verified by Green Light right now, worked out on the server (v0.1.1). */
  verifiedIds?: string[];
  /** Per creator id: the kit the offer is priced on, for the price-and-views forecast. A missing key forecasts with no data. */
  forecastKits?: Record<string, ForecastKit>;
  /** Per creator id: own price beside stats price (0052). A missing key draws no table. */
  rates?: Record<string, RateRow[]>;
  items: DiscoverEntry[];
  total: number;
  page: number;
  pages: number;
  query: DiscoveryQuery;
  selected: DiscoverEntry | null;
  directoryEmpty: boolean;
  /** The company's own lists (null for admins, who have none). */
  shortlists?: { id: string; name: string; hasCreator: boolean }[] | null;
}) {
  const { t, locale } = useTranslation();
  const [showFilters, setShowFilters] = useState(false);
  const { snap, label } = useTaxonomy();

  const card = (c: DiscoverEntry, highlight = false) => {
    const cats = knownCategories(c.creator_categories ?? (c.content_category ? [c.content_category] : []), snap);
    const games = knownGames(c.creator_games, snap);
    return (
      <GlassPanel
        key={`${highlight ? "sel-" : ""}${c.creator_id}`}
        className={`p-5 ${highlight ? "border-brand-green/40 ring-1 ring-brand-green/25" : ""}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            {c.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={c.avatar_url} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
            ) : (
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-fg/8 text-sm font-semibold text-fg/60">
                {c.full_name.slice(0, 1)}
              </span>
            )}
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-sm font-semibold break-words text-fg">
                {c.full_name}
                {verifiedIds.includes(c.creator_id) ? (
                  <VerifiedBadge size="sm" short href={c.shareable_slug ? `/p/${c.shareable_slug}/verified` : undefined} />
                ) : null}
              </p>
              <p className="mt-0.5 text-xs text-fg-muted">
                {c.platforms?.length
                  ? c.platforms.map((p) => PLATFORM_LABELS[p as Platform] ?? p).join(", ")
                  : t("discover.noPlatforms")}
                {c.content_language ? ` · ${c.content_language}` : ""}
              </p>
              {cats.length || games.length ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {cats.map((k) => (
                    <span key={k} className="rounded-full bg-fg/6 px-2 py-0.5 text-xs text-fg/65">
                      {label(k)}
                    </span>
                  ))}
                  {games.map((g) => (
                    <span key={g} className="rounded-full bg-brand-green/10 px-2 py-0.5 text-xs text-accent">
                      {label(g)}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
          <OfferPanel creatorId={c.creator_id} creatorName={c.full_name} forecastKit={forecastKits[c.creator_id] ?? null} />
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-fg/8 pt-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs text-fg-muted">{t("g.metric.avg_views")}</dt>
            <dd className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-fg">
              {c.avg_views !== null ? compact(c.avg_views, locale) : "—"}
              <ProvenanceBadge provenance={c.avg_views !== null ? directoryReachProvenance(c.stats_synced_at, new Date()) : "missing"} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">{t("g.metric.engagement_rate")}</dt>
            <dd className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-fg">
              {c.engagement_rate !== null ? `${Number(c.engagement_rate)}%` : "—"}
              <ProvenanceBadge provenance={c.engagement_rate !== null ? directoryReachProvenance(c.stats_synced_at, new Date()) : "missing"} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">{t("g.metric.base_rate_usd")}</dt>
            <dd className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-fg">
              {c.base_rate_usd !== null && c.base_rate_usd !== undefined ? `$${Number(c.base_rate_usd)}` : "—"}
              <ProvenanceBadge provenance={c.base_rate_usd !== null && c.base_rate_usd !== undefined ? "self_reported" : "missing"} />
            </dd>
          </div>
        </dl>

        {rates[c.creator_id] ? <RateTable rows={rates[c.creator_id]} /> : null}

        <div className="mt-4 border-t border-fg/8 pt-4">
          <CountryShareList
            shares={(c.freshVerified ? c.verified_top_countries : c.declared_top_countries) as CountryShare[] | null}
            verified={c.freshVerified}
            emptyHint={t("discover.noGeography")}
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs">
          {c.shareable_slug ? (
            <Link href={`/p/${c.shareable_slug}`} className="text-accent underline underline-offset-4" target="_blank">
              {t("discover.viewProfile")}
            </Link>
          ) : null}
          <button
            type="button"
            onClick={() => emitG({ type: "compare", creatorId: c.creator_id, name: c.full_name })}
            className="text-accent underline underline-offset-4"
          >
            {t("discover.addToCompare")}
          </button>
          <button
            type="button"
            onClick={() => emitG({ type: "ask", text: t("discover.askGAbout", { name: c.full_name }) })}
            className="text-fg-muted underline underline-offset-4 hover:text-fg"
          >
            {t("discover.askG")}
          </button>
        </div>
      </GlassPanel>
    );
  };

  const activeFilters = [query.category, query.game, query.platform, query.country, query.minViews, query.verifiedOnly ? "1" : null].filter(Boolean).length;

  return (
    <>
      <SectionHeader title={t("discover.title")} description={t("discover.description")} />

      <GlassPanel as="section" className="mb-4 p-4 sm:p-5">
        <form method="get" action="/discover" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1 text-xs text-fg-muted lg:col-span-2">
            <span>{t("discover.search")}</span>
            <input name="q" defaultValue={query.q} className={INPUT} placeholder={t("discover.searchPlaceholder")} />
          </label>
          <label className="space-y-1 text-xs text-fg-muted">
            <span>{t("discover.sort")}</span>
            <select name="sort" defaultValue={query.sort} className={INPUT}>
              {DISCOVERY_SORTS.map((s) => (
                <option key={s} value={s}>
                  {t(`discover.sortBy.${s}`)}
                </option>
              ))}
            </select>
          </label>
          {/* Phones: search and sort stay visible; the other filters fold
              behind one button so results are on the first screen. From sm
              up every filter shows, as before. */}
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            aria-expanded={showFilters}
            aria-controls="discover-more-filters"
            className="inline-flex h-10 items-center justify-center rounded-full border border-line-strong bg-surface px-4 text-sm font-medium text-fg-secondary hover:bg-surface-hover focus-visible:focus-ring sm:hidden"
          >
            {showFilters ? t("discover.fewerFilters") : t("discover.moreFilters", { count: activeFilters })}
          </button>
          <div id="discover-more-filters" className={`${showFilters ? "grid" : "hidden"} gap-3 sm:contents`}>
          <label className="space-y-1 text-xs text-fg-muted">
            <span>{t("discover.category")}</span>
            <select name="category" defaultValue={query.category ?? ""} className={INPUT}>
              <option value="">{t("discover.any")}</option>
              {termsOf(snap, "category").map(({ id }) => (
                <option key={id} value={id}>
                  {label(id)}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs text-fg-muted">
            <span>{t("discover.game")}</span>
            <select name="game" defaultValue={query.game ?? ""} className={INPUT}>
              <option value="">{t("discover.any")}</option>
              {termsOf(snap, "genre").map((ge) => (
                <optgroup key={ge.id} label={label(ge.id)}>
                  {termsOf(snap, "game").filter((g) => g.parent_id === ge.id).map(({ id }) => (
                    <option key={id} value={id}>{label(id)}</option>
                  ))}
                </optgroup>
              ))}
              {termsOf(snap, "game").filter((g) => !termsOf(snap, "genre").some((ge) => ge.id === g.parent_id)).map(({ id }) => (
                <option key={id} value={id}>{label(id)}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs text-fg-muted">
            <span>{t("discover.platform")}</span>
            <select name="platform" defaultValue={query.platform ?? ""} className={INPUT}>
              <option value="">{t("discover.any")}</option>
              {(Object.keys(PLATFORM_LABELS) as Platform[]).map((p) => (
                <option key={p} value={p}>
                  {PLATFORM_LABELS[p]}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs text-fg-muted">
            <span>{t("discover.country")}</span>
            <input
              name="country"
              defaultValue={query.country ?? ""}
              maxLength={2}
              placeholder="EG"
              className={`${INPUT} uppercase`}
              dir="ltr"
            />
          </label>
          <label className="space-y-1 text-xs text-fg-muted">
            <span>{t("discover.minViews")}</span>
            <input name="minViews" type="number" min={0} defaultValue={query.minViews ?? ""} className={INPUT} dir="ltr" />
          </label>
          <label className="flex items-center gap-2 text-xs text-fg-muted sm:col-span-2 lg:col-span-2">
            <input type="checkbox" name="verified" value="1" defaultChecked={query.verifiedOnly} className="h-4 w-4 accent-brand-green" />
            {t("discover.verifiedOnly")}
          </label>
          </div>
          <div className="flex items-end gap-3 sm:col-span-2 lg:col-span-2 lg:justify-end">
            <Link href="/discover" className="text-xs text-fg-muted underline underline-offset-4 hover:text-fg">
              {t("discover.reset")}
            </Link>
            <button
              type="submit"
              className="inline-flex h-10 items-center rounded-full bg-brand-green px-5 text-sm font-semibold text-ink transition-colors hover:bg-[#57d61d] focus-visible:focus-ring"
            >
              {t("discover.apply")}
            </button>
          </div>
        </form>
        <p className="mt-3 text-xs leading-relaxed text-fg-muted">{t(`discover.sortExplain.${query.sort}`)}</p>
      </GlassPanel>

      {selected ? <div className="mb-4">{card(selected, true)}</div> : null}
      {selected && shortlists ? (
        <div className="mb-4">
          <SaveToShortlist creatorId={selected.creator_id} creatorName={selected.full_name} lists={shortlists} />
        </div>
      ) : null}

      {directoryEmpty ? (
        <EmptyState title={t("discover.emptyTitle")} body={t("discover.emptyBody")} />
      ) : items.length === 0 ? (
        <EmptyState title={t("discover.noMatchTitle")} body={t("discover.noMatchBody")} />
      ) : (
        <>
          <p className="mb-3 text-xs text-fg-muted" aria-live="polite">
            {t("discover.resultCount", { count: total })}
          </p>
          <div className="space-y-3">{items.map((c) => card(c))}</div>
          <div className="mt-5">
            <Pagination
              page={page}
              totalPages={pages}
              basePath="/discover"
              query={{
                q: query.q || undefined,
                category: query.category || undefined,
                game: query.game || undefined,
                platform: query.platform || undefined,
                country: query.country || undefined,
                minViews: query.minViews !== null ? String(query.minViews) : undefined,
                verified: query.verifiedOnly ? "1" : undefined,
                sort: query.sort !== "reach" ? query.sort : undefined,
              }}
            />
          </div>
        </>
      )}
    </>
  );
}
