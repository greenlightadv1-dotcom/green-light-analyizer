"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import Link from "next/link";
import { animate, motion, useInView, useReducedMotion, type Variants } from "framer-motion";
import { GLamp } from "@/components/g/GLamp";
import { PLATFORM_LABELS } from "@/lib/media-kit/platforms";
import { socialUrl } from "@/lib/media-kit/social-url";
import { KIT_COPY, type KitLang } from "@/lib/media-kit/public-kit-copy";
import { cleanVideoTitle, compact, flagOf, growthPct, kitTotals, youtubeThumb, youtubeWatch, type KitPlatform, type KitVideo, type KitViewer, type PublicKit } from "@/lib/media-kit/public-kit";
import type { Platform, PublicPortfolioItem } from "@/lib/types/database";
import { ArrowIcon, CheckBadgeIcon, LockIcon, PlatformMark, ShareIcon } from "./icons";
import "./public-kit.css";

/**
 * The public media kit, /p/<slug> (CLAUDE.md §55), in the /links page's look:
 * forest night, the brand lime, drifting light, rising sparks, cards that
 * light up under the pointer, numbers that count up as they come into view.
 *
 * Everything shown comes from creator_public_profile / creator_public_media_kit
 * (fixed field lists, the creator's own switches) and the public portfolio.
 * No email, phone or rate card. Videos are the creator's own YouTube
 * thumbnails linking to YouTube (the page's frame policy allows no embeds).
 *
 * Numbers stay inside Green Light: when the kit arrives locked (the server
 * already took every figure out), the numbers sections show closed, with
 * soft placeholder shapes under a blur and a lock, and a sign-in button.
 * The placeholders are fixed shapes, never real or fake figures.
 */

export type KitProfile = {
  full_name: string;
  avatar_url: string | null;
  bio: string;
  country: string | null;
  primary_language: string | null;
  social_links: Partial<Record<"youtube" | "instagram" | "tiktok" | "x" | "twitch", string>> | null;
  base_rate_usd: number | null;
  platforms: string[];
};

const SOCIAL_ORDER = ["youtube", "instagram", "tiktok", "x", "twitch"] as const;
const SOCIAL_LABEL: Record<(typeof SOCIAL_ORDER)[number], string> = { youtube: "YouTube", instagram: "Instagram", tiktok: "TikTok", x: "X", twitch: "Twitch" };
const WORK_PLATFORM: Record<string, string> = { youtube: "YouTube", twitch: "Twitch", kick: "Kick", instagram: "Instagram", tiktok: "TikTok", x: "X", other: "" };

/** Fixed positions so the server and the browser draw the same sparks. */
const SPARKS = Array.from({ length: 14 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  delay: (i * 1.7) % 9,
  duration: 9 + ((i * 5) % 7),
  size: 2 + (i % 3),
}));

function platformName(p: string): string {
  return PLATFORM_LABELS[p as Platform] ?? p;
}

/** A number that counts up from 0 the first time it scrolls into view. */
function CountUp({ value, format = compact }: { value: number; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!inView || reduce) return;
    const controls = animate(0, value, { duration: 1.4, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setShown(v) });
    return () => controls.stop();
  }, [inView, reduce, value]);
  return (
    <span ref={ref} dir="ltr">
      {format(reduce ? value : shown)}
    </span>
  );
}

function Section({ title, children, delay = 0 }: { title: string; children: ReactNode; delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.section
      className="kit-section"
      initial={reduce ? false : { opacity: 0, y: 26, filter: "blur(6px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      <h2 className="kit-h2">{title}</h2>
      {children}
    </motion.section>
  );
}

function spotlight(e: ReactPointerEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
}

/** Blurred placeholder bars under a lock. Shapes only: no figure, real or made up, is in the page. */
function LockedStats({ lang, rows = 3 }: { lang: KitLang; rows?: number }) {
  const c = KIT_COPY[lang];
  return (
    <div className="kit-locked" role="img" aria-label={c.lockedLabel}>
      <div className="kit-locked-blur" aria-hidden>
        <span className="ph ph-big" />
        {Array.from({ length: rows }, (_, i) => (
          <span key={i} className="ph-row">
            <span className="ph ph-label" style={{ width: `${46 + ((i * 17) % 30)}%` }} />
            <span className="ph ph-value" />
          </span>
        ))}
      </div>
      <span className="kit-lock-badge" aria-hidden>
        <LockIcon />
      </span>
    </div>
  );
}

/** The closed numbers: what is behind the lock and the one way in. */
function LockPanel({ lang, slug, viewer }: { lang: KitLang; slug: string; viewer: KitViewer }) {
  const c = KIT_COPY[lang];
  return (
    <div className="kit-lock-panel">
      <span className="kit-lock-badge"><LockIcon /></span>
      <p className="title">{c.lockTitle}</p>
      <p className="body">{c.lockBody}</p>
      {viewer === "guest" ? (
        <a href={`/login?next=${encodeURIComponent(`/p/${slug}`)}`} className="kit-lock-cta" onPointerMove={spotlight}>
          <span>{c.lockCta}</span>
          <span className="go"><ArrowIcon /></span>
        </a>
      ) : (
        <p className="member">{c.lockMember}</p>
      )}
    </div>
  );
}

function PlatformCard({ p, lang, date, locked }: { p: KitPlatform; lang: KitLang; date: (iso: string) => string; locked: boolean }) {
  const c = KIT_COPY[lang];
  const pct = growthPct(p);
  const followers = p.followers ?? p.followersDeclared;
  const stats: { label: string; value: ReactNode; note?: string }[] = [];
  if (p.medianViews !== null) {
    stats.push({ label: c.longViews, value: <CountUp value={p.medianViews} />, note: p.viewsLow !== null && p.viewsHigh !== null ? c.range(compact(p.viewsLow), compact(p.viewsHigh)) : undefined });
  }
  if (p.shortsMedianViews !== null) {
    stats.push({ label: c.shortsViews, value: <CountUp value={p.shortsMedianViews} />, note: p.shortsLow !== null && p.shortsHigh !== null ? c.range(compact(p.shortsLow), compact(p.shortsHigh)) : undefined });
  }
  if (p.avgViewsDeclared !== null) stats.push({ label: c.declaredViews, value: <CountUp value={p.avgViewsDeclared} /> });
  if (p.avgLiveViewers !== null) stats.push({ label: c.liveViewers, value: <CountUp value={p.avgLiveViewers} /> });
  if (p.engagementRate !== null) stats.push({ label: c.engagement, value: <span dir="ltr">{`${Number(p.engagementRate).toLocaleString("en-US", { maximumFractionDigits: 2 })}%`}</span> });
  if (p.mediaCount !== null && p.mediaCount > 0) stats.push({ label: c.posts, value: <CountUp value={p.mediaCount} /> });

  return (
    <article className={`kit-card kit-platform tone-${p.platform}`} onPointerMove={spotlight}>
      <header className="kit-platform-head">
        <span className="chip">
          <PlatformMark platform={p.platform} />
        </span>
        <span className="kit-platform-name">
          <span className="name">{platformName(p.platform)}</span>
          {p.handle ? <span className="handle" dir="ltr">{p.handle.startsWith("@") || p.handle.startsWith("UC") ? p.handle : `@${p.handle}`}</span> : null}
        </span>
      </header>

      {locked ? <LockedStats lang={lang} /> : null}

      {!locked && followers !== null ? (
        <div className="kit-followers">
          <span className="big">
            <CountUp value={followers} />
          </span>
          <span className="unit">{c.followers}</span>
          {p.followers === null ? <span className="kit-tag">{c.declared}</span> : null}
        </div>
      ) : null}

      {pct !== null && p.growth30d !== null && p.growth30d !== 0 ? (
        <p className={`kit-growth ${p.growth30d > 0 ? "up" : "down"}`}>
          <span aria-hidden>{p.growth30d > 0 ? "▲" : "▼"}</span>
          <span dir="ltr">{`${p.growth30d > 0 ? "+" : ""}${pct}%`}</span>
          <span className="muted">{c.gained(`${p.growth30d > 0 ? "+" : ""}${compact(p.growth30d)}`)}</span>
        </p>
      ) : null}

      {stats.length ? (
        <dl className="kit-stats">
          {stats.map((s) => (
            <div key={s.label} className="kit-stat">
              <dt>{s.label}</dt>
              <dd>{s.value}</dd>
              {s.note ? <dd className="note">{s.note}</dd> : null}
            </div>
          ))}
        </dl>
      ) : null}

      {locked ? null : <p className="kit-source">{p.syncedAt ? c.updated(date(p.syncedAt)) : c.declared}</p>}
    </article>
  );
}

function VideoGrid({ videos, lang, date }: { videos: KitVideo[]; lang: KitLang; date: (iso: string) => string }) {
  const c = KIT_COPY[lang];
  const reduce = useReducedMotion();
  const list: Variants = { hidden: {}, show: { transition: { staggerChildren: reduce ? 0 : 0.06 } } };
  const item: Variants = reduce ? { hidden: { opacity: 0 }, show: { opacity: 1 } } : { hidden: { opacity: 0, y: 18, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 260, damping: 24 } } };
  return (
    <motion.ul className="kit-videos" variants={list} initial="hidden" whileInView="show" viewport={{ once: true, margin: "-40px" }}>
      {videos.map((v) => (
        <motion.li key={v.id} variants={item}>
          <a href={youtubeWatch(v.id)} target="_blank" rel="noopener noreferrer" className="kit-video" onPointerMove={spotlight} aria-label={`${cleanVideoTitle(v.title)} · ${c.watchOn}`}>
            <span className="thumb">
              {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's own thumbnail for the creator's video */}
              <img src={youtubeThumb(v.id)} alt="" loading="lazy" referrerPolicy="no-referrer" />
              <span className="play" aria-hidden>
                <svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5L8 5.5Z" fill="currentColor" /></svg>
              </span>
            </span>
            <span className="meta">
              <span className="title" dir="auto">{cleanVideoTitle(v.title)}</span>
              <span className="sub">
                {v.views !== null ? c.views(compact(v.views)) : ""}
                {v.publishedAt ? ` · ${date(v.publishedAt)}` : ""}
              </span>
            </span>
          </a>
        </motion.li>
      ))}
    </motion.ul>
  );
}

export function PublicKitView({
  lang,
  slug,
  profile,
  kit,
  viewer,
  portfolio,
  verified,
}: {
  lang: KitLang;
  slug: string;
  profile: KitProfile;
  kit: PublicKit;
  viewer: KitViewer;
  portfolio: PublicPortfolioItem[];
  verified: boolean;
}) {
  const c = KIT_COPY[lang];
  const reduce = useReducedMotion();
  const [shared, setShared] = useState(false);
  const [tab, setTab] = useState<"top" | "recent">(kit.topVideos.length ? "top" : "recent");
  const dateFmt = useMemo(() => new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Cairo" }), [lang]);
  const date = useCallback((iso: string) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? "" : dateFmt.format(d);
  }, [dateFmt]);
  const totals = kitTotals(kit);
  const videos = tab === "top" ? kit.topVideos : kit.recentVideos;
  const socials = SOCIAL_ORDER.filter((k) => profile.social_links?.[k]);
  // Platforms the creator lists but that have no numbers on this page (switched off or not connected).
  const extraPlatforms = profile.platforms.filter((p) => !kit.platforms.some((k) => k.platform === p));

  const share = useCallback(async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${profile.full_name} · ${c.mediaKit}`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShared(true);
      window.setTimeout(() => setShared(false), 2000);
    } catch {
      // The share sheet was closed or the clipboard is blocked: nothing to do.
    }
  }, [profile.full_name, c.mediaKit]);

  return (
    <div className="gl-kit" dir={lang === "ar" ? "rtl" : "ltr"} lang={lang}>
      <div className="gl-kit-bg" aria-hidden>
        <span className="aurora aurora-a" />
        <span className="aurora aurora-b" />
        <span className="aurora aurora-c" />
        <span className="grid" />
        {SPARKS.map((s, i) => (
          <span key={i} className="spark" style={{ left: `${s.left}%`, width: s.size, height: s.size, animationDelay: `${s.delay}s`, animationDuration: `${s.duration}s` }} />
        ))}
      </div>

      <main className="gl-kit-main">
        <div className="kit-top">
          <Link href="/" className="kit-brand" aria-label="Green Light">
            <GLamp size={28} state="idle" surface="dark" />
            <span dir="ltr">
              Green <b>Light</b>
            </span>
          </Link>
          <button type="button" onClick={share} className="kit-share">
            <ShareIcon />
            <span>{shared ? c.copied : c.share}</span>
          </button>
        </div>

        {/* Who */}
        <section className="kit-hero">
          <motion.div
            className="kit-avatar"
            initial={reduce ? false : { scale: 0.4, opacity: 0, y: 24 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 170, damping: 15, delay: 0.1 }}
          >
            <span className="halo" aria-hidden />
            <span className="halo halo-2" aria-hidden />
            <span className="ring">
              {profile.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element -- the creator's own avatar, any https host
                <img src={profile.avatar_url} alt="" referrerPolicy="no-referrer" />
              ) : (
                <span className="initial">{profile.full_name.charAt(0).toUpperCase()}</span>
              )}
            </span>
          </motion.div>

          <motion.div
            className="kit-id"
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="kit-eyebrow">{c.mediaKit}</p>
            <h1 dir="auto">{profile.full_name}</h1>
            {verified ? (
              <a href={`/p/${slug}/verified`} className="kit-verified">
                <CheckBadgeIcon />
                <span>{c.verified}</span>
              </a>
            ) : null}
            {profile.country || profile.primary_language ? (
              <p className="kit-meta">{[profile.country, profile.primary_language].filter(Boolean).join(" · ")}</p>
            ) : null}
            {kit.content?.niche || kit.content?.subNiches.length ? (
              <ul className="kit-chips">
                {[kit.content?.niche, ...(kit.content?.subNiches ?? [])].filter((x): x is string => !!x).slice(0, 5).map((x) => (
                  <li key={x} dir="auto">{x}</li>
                ))}
              </ul>
            ) : null}
            {profile.bio ? <p className="kit-bio" dir="auto">{profile.bio}</p> : null}
          </motion.div>
        </section>

        {viewer === "owner" && kit.platforms.length ? <p className="kit-owner-note">{c.ownerNote}</p> : null}

        {/* Headline numbers, or the lock when the viewer is outside Green Light */}
        {kit.locked && (kit.platforms.length || kit.hasAudience) ? (
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <LockPanel lang={lang} slug={slug} viewer={viewer} />
          </motion.div>
        ) : !kit.locked && kit.platforms.length ? (
          <motion.div
            className="kit-totals"
            initial={reduce ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            {totals.followers > 0 ? (
              <div className="kit-total">
                <span className="big"><CountUp value={totals.followers} /></span>
                <span className="label">{c.totalFollowers}</span>
              </div>
            ) : null}
            {totals.bestViews !== null ? (
              <div className="kit-total">
                <span className="big"><CountUp value={totals.bestViews} /></span>
                <span className="label">{c.typicalViews}</span>
              </div>
            ) : null}
            <div className="kit-total">
              <span className="big"><CountUp value={totals.platforms} /></span>
              <span className="label">{c.platforms}</span>
            </div>
          </motion.div>
        ) : null}

        {kit.platforms.length ? (
          <Section title={c.platformsTitle}>
            <div className="kit-platforms">
              {kit.platforms.map((p) => (
                <PlatformCard key={p.platform} p={p} lang={lang} date={date} locked={kit.locked} />
              ))}
            </div>
            {extraPlatforms.length ? (
              <ul className="kit-chips kit-chips-quiet">
                {extraPlatforms.map((p) => <li key={p}>{platformName(p)}</li>)}
              </ul>
            ) : null}
          </Section>
        ) : profile.platforms.length ? (
          <Section title={c.platformsTitle}>
            <ul className="kit-chips">
              {profile.platforms.map((p) => <li key={p}>{platformName(p)}</li>)}
            </ul>
          </Section>
        ) : null}

        {kit.locked && kit.hasAudience ? (
          <Section title={c.audienceTitle}>
            <div className="kit-card kit-audience">
              <LockedStats lang={lang} rows={4} />
            </div>
          </Section>
        ) : null}

        {kit.platforms.some((p) => p.topCountries.length) ? (
          <Section title={c.audienceTitle}>
            <div className="kit-card kit-audience">
              {kit.platforms.filter((p) => p.topCountries.length).slice(0, 1).map((p) => (
                <ul key={p.platform} className="kit-bars">
                  {p.topCountries.map((country, i) => (
                    <li key={country.country}>
                      <span className="label">
                        <span aria-hidden>{flagOf(country.country)}</span>
                        <span dir="ltr">{country.country}</span>
                      </span>
                      <span className="track">
                        <motion.span
                          className="fill"
                          initial={reduce ? false : { width: 0 }}
                          whileInView={{ width: `${Math.min(100, country.pct)}%` }}
                          viewport={{ once: true }}
                          transition={{ duration: 1.1, delay: 0.1 + i * 0.08, ease: [0.22, 1, 0.36, 1] }}
                          style={reduce ? { width: `${Math.min(100, country.pct)}%` } : undefined}
                        />
                      </span>
                      <span className="pct" dir="ltr">{`${country.pct}%`}</span>
                    </li>
                  ))}
                </ul>
              ))}
              {kit.content?.audience ? <p className="kit-audience-line" dir="auto">{kit.content.audience}</p> : null}
              <p className="kit-source">{c.audienceNote}</p>
            </div>
          </Section>
        ) : null}

        {kit.topVideos.length || kit.recentVideos.length ? (
          <Section title={c.videosTitle}>
            {kit.topVideos.length && kit.recentVideos.length ? (
              <div className="kit-tabs" role="tablist">
                <button type="button" role="tab" aria-selected={tab === "top"} className={tab === "top" ? "on" : ""} onClick={() => setTab("top")}>{c.topTab}</button>
                <button type="button" role="tab" aria-selected={tab === "recent"} className={tab === "recent" ? "on" : ""} onClick={() => setTab("recent")}>{c.recentTab}</button>
              </div>
            ) : null}
            <VideoGrid key={tab} videos={videos} lang={lang} date={date} />
          </Section>
        ) : null}

        {kit.content && (kit.content.formats.length || kit.content.language) ? (
          <Section title={c.contentTitle}>
            <dl className="kit-card kit-content">
              {kit.content.niche ? (
                <div><dt>{c.niche}</dt><dd dir="auto">{kit.content.niche}</dd></div>
              ) : null}
              {kit.content.formats.length ? (
                <div><dt>{c.formats}</dt><dd dir="auto">{kit.content.formats.join(" · ")}</dd></div>
              ) : null}
              {kit.content.language ? (
                <div><dt>{c.language}</dt><dd dir="auto">{kit.content.language}</dd></div>
              ) : null}
            </dl>
          </Section>
        ) : null}

        {profile.base_rate_usd !== null ? (
          <Section title={c.rateTitle}>
            <div className="kit-card kit-rate" onPointerMove={spotlight}>
              <span className="big" dir="ltr">{`$${profile.base_rate_usd.toLocaleString("en-US")}+`}</span>
              <p>{c.rateNote}</p>
            </div>
          </Section>
        ) : null}

        {portfolio.length ? (
          <Section title={c.workTitle}>
            <ul className="kit-card kit-work">
              {portfolio.map((item, i) => (
                <li key={i}>
                  <p className="title" dir="auto">{item.title}</p>
                  <p className="sub">{[item.platform ? WORK_PLATFORM[item.platform] : "", item.brand_name ?? "", item.published_on ?? ""].filter(Boolean).join(" · ")}</p>
                  {item.description ? <p className="desc" dir="auto">{item.description}</p> : null}
                  {item.url ? (
                    <a href={item.url} target="_blank" rel="noopener noreferrer nofollow" dir="ltr">{item.url}</a>
                  ) : null}
                </li>
              ))}
            </ul>
          </Section>
        ) : null}

        {socials.length ? (
          <Section title={c.socialTitle}>
            <ul className="kit-socials">
              {socials.map((k) => {
                const href = socialUrl(k, profile.social_links?.[k]);
                const inner = (
                  <>
                    <span className="chip"><PlatformMark platform={k} /></span>
                    <span className="text">
                      <span className="title">{SOCIAL_LABEL[k]}</span>
                      <span className="sub" dir="ltr">{profile.social_links?.[k]}</span>
                    </span>
                    {href ? <span className="go"><ArrowIcon /></span> : null}
                  </>
                );
                return (
                  <li key={k}>
                    {href ? (
                      <a href={href} target="_blank" rel="noopener noreferrer nofollow" className={`kit-link tone-${k}`} onPointerMove={spotlight}>{inner}</a>
                    ) : (
                      <span className={`kit-link tone-${k}`}>{inner}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </Section>
        ) : null}

        {!kit.platforms.length && !kit.topVideos.length && !profile.platforms.length ? <p className="kit-empty">{c.noData}</p> : null}

        <footer className="kit-foot">
          <p>{c.footer(profile.full_name)}</p>
        </footer>
      </main>

      {/* The one way to reach the creator: an offer through Green Light. */}
      <motion.div
        className="kit-cta-wrap"
        initial={reduce ? false : { y: 90, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 22, delay: 0.9 }}
      >
        <a href={`/p/${slug}/hire`} className="kit-cta" onPointerMove={spotlight}>
          <span className="chip"><GLamp size={26} state="happy" surface="dark" /></span>
          <span className="text">
            <span className="title">{c.cta}</span>
            <span className="sub">{c.ctaNote}</span>
          </span>
          <span className="go"><ArrowIcon /></span>
        </a>
      </motion.div>
    </div>
  );
}
