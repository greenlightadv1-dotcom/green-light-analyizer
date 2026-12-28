/**
 * The article's own share picture and description (CLAUDE.md §51), for G's
 * news card: og:image / twitter:image and og:description / description from
 * the page's <head>. Nothing else of the article is read or kept.
 *
 * The picture is shown by link (the reader's browser loads it from the
 * publisher, with no referrer); the description only feeds G's two-line
 * summary and is never shown as is. Both are untrusted publisher text.
 *
 * Pure — tested in news.test.ts.
 */

import { cleanLink } from "./gdelt.ts";

export type ArticleMeta = { image: string | null; description: string };

export const ARTICLE_LIMITS = { timeoutMs: 5_000, maxBytes: 400_000, descriptionMax: 400 } as const;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", "#39": "'", nbsp: " " };

function decode(s: string): string {
  return s.replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 31 ? String.fromCodePoint(n) : "";
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

function attr(tag: string, name: string): string | null {
  const m = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag);
  return m ? (m[2] ?? m[3] ?? m[4] ?? "") : null;
}

/** An https picture link, resolved against the page; nothing else. */
export function cleanImage(raw: string | null | undefined, pageUrl: string): string | null {
  if (!raw) return null;
  try {
    return cleanLink(new URL(decode(raw.trim()), pageUrl).toString())?.url ?? null;
  } catch {
    return null;
  }
}

/** Reads only <meta> tags in the page's head. */
export function parseArticleMeta(html: string, pageUrl: string): ArticleMeta {
  const head = html.slice(0, ARTICLE_LIMITS.maxBytes).split(/<\/head>/i)[0];
  const metas = new Map<string, string>();
  for (const m of head.matchAll(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const tag = m[0];
    const key = (attr(tag, "property") ?? attr(tag, "name") ?? "").toLowerCase();
    const content = attr(tag, "content");
    if (key && content && !metas.has(key)) metas.set(key, content);
  }
  const image = cleanImage(metas.get("og:image:secure_url") ?? metas.get("og:image") ?? metas.get("twitter:image") ?? null, pageUrl);
  const description = decode(metas.get("og:description") ?? metas.get("description") ?? metas.get("twitter:description") ?? "")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, ARTICLE_LIMITS.descriptionMax);
  return { image, description };
}

/** A public https page worth asking: no IP literal, no local or internal name. */
export function fetchableArticle(url: string): boolean {
  const link = cleanLink(url);
  if (!link) return false;
  const host = new URL(link.url).hostname.toLowerCase();
  if (/^\[|^\d+(\.\d+){3}$/.test(host)) return false;
  if (host === "localhost" || /\.(local|internal|localhost|lan|home|corp)$/.test(host)) return false;
  return true;
}
