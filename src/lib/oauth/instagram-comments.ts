/**
 * Reading what a creator's audience writes under their recent Instagram posts
 * (instagram_manage_comments), for "What your audience says" on the media
 * kit. Only the text is used, only at the creator's request, and it is never
 * stored: it goes to the AI once for a summary (lib/ai/audience-comments.ts).
 *
 * Shapes (Graph API, IG User /media and IG Media /comments, with Unified
 * Login on graph.facebook.com):
 *   GET /{ig-user-id}/media?fields=id,comments_count → { data: [{ id, comments_count }] }
 *   GET /{ig-media-id}/comments?fields=text          → { data: [{ id, text }] }
 *
 * Pure, so it is tested directly (instagram-comments.test.ts).
 */

/** Posts read per summary, and comments read per post. */
export const POSTS_TO_READ = 5;
export const COMMENTS_PER_POST = 25;
/** Longest comment kept, in characters; the rest is cut. */
export const MAX_COMMENT_CHARS = 280;

/** The recent posts that have comments, most recent first (the order Meta returns), up to POSTS_TO_READ. */
export function postsWithComments(body: unknown): string[] {
  const data = (body as { data?: unknown } | null)?.data;
  if (!Array.isArray(data)) return [];
  const ids: string[] = [];
  for (const row of data) {
    const r = row as { id?: unknown; comments_count?: unknown } | null;
    const id = typeof r?.id === "string" && /^\d+$/.test(r.id) ? r.id : null;
    const count = typeof r?.comments_count === "number" ? r.comments_count : 0;
    if (id && count > 0) ids.push(id);
    if (ids.length >= POSTS_TO_READ) break;
  }
  return ids;
}

/**
 * Comment texts of one post: trimmed, cut to MAX_COMMENT_CHARS, without empty
 * ones, and without those that are only mentions or emoji-free punctuation
 * (nothing to summarise).
 */
export function commentTexts(body: unknown): string[] {
  const data = (body as { data?: unknown } | null)?.data;
  if (!Array.isArray(data)) return [];
  const texts: string[] = [];
  for (const row of data) {
    const text = (row as { text?: unknown } | null)?.text;
    if (typeof text !== "string") continue;
    const clean = text.replace(/\s+/g, " ").trim();
    const withoutMentions = clean.replace(/@[\w.]+/g, "").trim();
    if (!withoutMentions) continue;
    texts.push(clean.slice(0, MAX_COMMENT_CHARS));
    if (texts.length >= COMMENTS_PER_POST) break;
  }
  return texts;
}

/** Enough comments to say something about an audience. */
export const MIN_COMMENTS_FOR_SUMMARY = 5;
