import "server-only";

import { createClient } from "@/lib/supabase/server";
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
