/**
 * The one-line headline shown under "New message" in the notification list.
 *
 * A message notification stores only ids (0030), so the list used to say "New
 * message" and nothing else. The headline is read at display time from the
 * room's own messages (through the caller's RLS), never copied into the
 * notification. For an emailed offer the first line of the offer is its masked
 * subject, which is what the creator wants to see.
 *
 * Pure: no I/O, so it is unit-tested directly (preview.test.ts).
 */

export const HEADLINE_MAX = 60;

/** What the headline helper needs from a stored message. */
export type HeadlineMessage = {
  chat_id: string | null;
  sender_id: string | null;
  message_text: string;
  created_at: string | null;
};

/** What it needs from a notification. */
export type HeadlineNotification = {
  id: string;
  chat_id: string | null;
  read_at: string | null;
  created_at: string;
};

/** The platform's own opening summary (`summaryMessage`) is not a headline. */
const PLATFORM_SUMMARY = /^\s*Deal Co-Pilot\s*[—-]/;

/**
 * The first non-empty line of a message, shortened. Null for a message that
 * has no readable line, or that is the platform's own Co-Pilot summary.
 */
export function messageHeadline(text: string): string | null {
  if (!text || PLATFORM_SUMMARY.test(text)) return null;
  const line = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l.length > 0);
  if (!line) return null;
  const collapsed = line.replace(/\s+/g, " ");
  if (collapsed.length <= HEADLINE_MAX) return collapsed;
  return `${collapsed.slice(0, HEADLINE_MAX - 1).trimEnd()}…`;
}

function time(value: string | null): number {
  const n = value ? Date.parse(value) : NaN;
  return Number.isFinite(n) ? n : NaN;
}

/**
 * Headline per notification id, for the notifications that belong to a room.
 *
 * - Messages the viewer wrote themselves are skipped: they never notify them.
 * - An unread notification stands for everything new in the room since it was
 *   raised (the database keeps one unread row per room), so it shows the
 *   room's latest headline.
 * - A read notification shows the message that raised it: the latest one at or
 *   before its time, else the first one after (the platform summary is written
 *   a moment before the offer it summarises).
 */
export function headlinesForNotifications(
  notifications: readonly HeadlineNotification[],
  messages: readonly HeadlineMessage[],
  viewerId: string,
): Record<string, string> {
  const byChat = new Map<string, { at: number; headline: string }[]>();
  for (const m of messages) {
    if (!m.chat_id || m.sender_id === viewerId) continue;
    const headline = messageHeadline(m.message_text);
    const at = time(m.created_at);
    if (!headline || Number.isNaN(at)) continue;
    const list = byChat.get(m.chat_id) ?? [];
    list.push({ at, headline });
    byChat.set(m.chat_id, list);
  }
  for (const list of byChat.values()) list.sort((a, b) => a.at - b.at);

  const out: Record<string, string> = {};
  for (const n of notifications) {
    if (!n.chat_id) continue;
    const list = byChat.get(n.chat_id);
    if (!list?.length) continue;
    if (!n.read_at) {
      out[n.id] = list[list.length - 1].headline;
      continue;
    }
    const raised = time(n.created_at);
    const upTo = list.filter((m) => m.at <= raised);
    out[n.id] = (upTo.length ? upTo[upTo.length - 1] : list[0]).headline;
  }
  return out;
}
