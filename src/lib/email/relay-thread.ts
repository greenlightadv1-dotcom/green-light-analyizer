import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database";
import { relaySubject } from "./format";
import { replyHeaders, replySubject } from "./threading";

/**
 * Where a relayed reply should land: the subject and threading headers that
 * put it in the conversation the company started (threading.ts).
 *
 * Reads the room's latest inbound email. With 0068 that row carries the
 * email's Message-ID, so the reply references it; without 0068 (or for a room
 * opened before it) only the stored subject is known, which still keeps the
 * reply in the same conversation in Outlook. A room with no inbound email at
 * all keeps the old platform subject. Never throws: threading is a courtesy,
 * and a failure here must not be the reason a reply is not sent.
 */
export async function loadRelayThread(
  client: SupabaseClient<Database>,
  chatId: string,
): Promise<{ subject: string; headers: Record<string, string> }> {
  const fallback = relaySubject(chatId);
  try {
    const anchored = await client
      .from("inbound_emails")
      .select("subject, rfc_message_id, rfc_references")
      .eq("chat_id", chatId)
      .not("rfc_message_id", "is", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!anchored.error && anchored.data?.rfc_message_id) {
      return {
        subject: replySubject(anchored.data.subject, fallback),
        headers: replyHeaders(anchored.data.rfc_message_id, anchored.data.rfc_references),
      };
    }

    // No 0068 yet, or no anchored email in this room: answer the subject only.
    const plain = await client
      .from("inbound_emails")
      .select("subject")
      .eq("chat_id", chatId)
      .not("subject", "is", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return { subject: replySubject(plain.data?.subject, fallback), headers: {} };
  } catch {
    return { subject: fallback, headers: {} };
  }
}
