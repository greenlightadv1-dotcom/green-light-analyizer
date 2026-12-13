import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { log } from "@/lib/log";
import { isJunkMessageNotification } from "@/lib/notifications/junk";
import { headlinesForNotifications } from "@/lib/notifications/preview";
import type { AppNotification, NotificationCategory } from "@/lib/types/database";

/** Reads with the caller's own client: RLS returns only their own rows. */

export async function listNotifications(limit = 50): Promise<AppNotification[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

export async function mutedCategories(profileId: string): Promise<NotificationCategory[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("notification_preferences")
    .select("muted_categories")
    .eq("profile_id", profileId)
    .maybeSingle();
  return data?.muted_categories ?? [];
}

/**
 * The headline of each message notification (its offer's subject, or the first
 * line of the latest message) and the sender shown for rooms that have no actor.
 *
 * Read with the caller's own client, so RLS limits it to rooms they are a party
 * to; a notification for a room they cannot read simply gets no headline. The
 * message window is bounded so a busy inbox cannot make this page slow.
 */
export async function messagePreviews(
  notifications: readonly AppNotification[],
  viewerId: string,
): Promise<{ headlines: Record<string, string>; senders: Record<string, string> }> {
  const chatIds = [...new Set(notifications.map((n) => n.chat_id).filter((id): id is string => !!id))];
  if (chatIds.length === 0) return { headlines: {}, senders: {} };
  const supabase = await createClient();
  const [messages, rooms] = await Promise.all([
    supabase
      .from("messages")
      .select("chat_id, sender_id, message_text, created_at")
      .in("chat_id", chatIds)
      .order("created_at", { ascending: false })
      .limit(300),
    supabase.from("deal_chats").select("id, sender_email").in("id", chatIds),
  ]);
  const headlines = headlinesForNotifications(notifications, messages.data ?? [], viewerId);
  const senders: Record<string, string> = {};
  for (const r of rooms.data ?? []) if (r.sender_email) senders[r.id] = r.sender_email;
  return { headlines, senders };
}

/**
 * Leaves message notifications for junk rooms (a newsletter, a no-reply robot,
 * a sign-in code mail; notifications/junk.ts) off the list, and marks any that
 * are unread as read so the bell stops counting them. The rooms and their mail
 * are not touched. Service role, scoped to the session's own id and to exactly
 * these rows, as markChatRead does.
 */
export async function dropJunkMessageNotifications(
  notifications: readonly AppNotification[],
  previews: { headlines: Record<string, string>; senders: Record<string, string> },
  viewerId: string,
): Promise<AppNotification[]> {
  const junk = notifications.filter((n) =>
    isJunkMessageNotification({
      kind: n.kind,
      sender: n.chat_id ? previews.senders[n.chat_id] ?? null : null,
      headline: previews.headlines[n.id] ?? null,
    }),
  );
  if (junk.length === 0) return [...notifications];
  const unread = junk.filter((n) => !n.read_at).map((n) => n.id);
  if (unread.length) {
    const { error } = await createAdminClient()
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("recipient_id", viewerId)
      .in("id", unread)
      .is("read_at", null);
    if (error) log.warn("notifications.junk_mark_read_failed", { count: unread.length, error });
  }
  const hidden = new Set(junk.map((n) => n.id));
  return notifications.filter((n) => !hidden.has(n.id));
}
