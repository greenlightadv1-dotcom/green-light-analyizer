/**
 * Fetching a channel's public thumbnail images, safely, for a future vision
 * model.
 *
 * NOT wired into anything today. The configured model (AI_ENDPOINT) is
 * text-only and chat.ts sends a single text turn, so the channel profile's
 * thumbnail style is inferred from titles, tags and stats and marked
 * `basis: "titles_only"`. This utility exists, tested, so that if a vision
 * model is ever configured the fetch cannot become an open proxy: it reaches
 * only YouTube's image host, over https, with a hard size cap and timeout, and
 * checks the bytes really are an image.
 */

/** The only host thumbnails are ever fetched from. */
export const THUMBNAIL_HOSTS: readonly string[] = ["i.ytimg.com"];
export const THUMBNAIL_MAX_BYTES = 400_000;
export const THUMBNAIL_TIMEOUT_MS = 5000;

/** https, an allowed host, no credentials, no custom port, a /vi/ thumbnail path. */
export function isAllowedThumbnailUrl(raw: string): boolean {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  return (
    u.protocol === "https:" &&
    THUMBNAIL_HOSTS.includes(u.hostname) &&
    u.username === "" &&
    u.password === "" &&
    u.port === "" &&
    /^\/vi(_webp)?\/[A-Za-z0-9_-]{6,20}\/[A-Za-z0-9_.-]+$/.test(u.pathname)
  );
}

type ImageResponse = {
  ok: boolean;
  headers: { get(name: string): string | null };
  body: ReadableStream<Uint8Array> | null;
};

export type ThumbnailFetch =
  | { ok: true; bytes: Uint8Array; contentType: string }
  | { ok: false; reason: "host_not_allowed" | "http_error" | "too_large" | "not_an_image" | "failed" };

const IMAGE_TYPES = new Set(["image/jpeg", "image/webp", "image/png"]);

export async function fetchThumbnail(
  url: string,
  fetcher: (url: string, init: { signal: AbortSignal; redirect: "error" }) => Promise<ImageResponse> = fetch as never,
): Promise<ThumbnailFetch> {
  if (!isAllowedThumbnailUrl(url)) return { ok: false, reason: "host_not_allowed" };
  try {
    // redirect: "error" so an allowed host cannot bounce us to another one.
    const res = await fetcher(url, { signal: AbortSignal.timeout(THUMBNAIL_TIMEOUT_MS), redirect: "error" });
    if (!res.ok || !res.body) return { ok: false, reason: "http_error" };
    const contentType = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (!IMAGE_TYPES.has(contentType)) return { ok: false, reason: "not_an_image" };
    const declared = Number(res.headers.get("content-length") ?? "0");
    if (declared > THUMBNAIL_MAX_BYTES) return { ok: false, reason: "too_large" };

    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > THUMBNAIL_MAX_BYTES) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, reason: "too_large" };
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      bytes.set(c, offset);
      offset += c.byteLength;
    }
    return { ok: true, bytes, contentType };
  } catch {
    return { ok: false, reason: "failed" };
  }
}
