import "server-only";

import { siteUrl } from "@/lib/constants/site";
import { stopUrl } from "@/lib/invites/rules";
import { inviteAddressHash, stopToken } from "@/lib/invites/tokens";
import { log } from "@/lib/log";
import type { createAdminClient } from "@/lib/supabase/admin";
import { escapeLikePattern } from "@/lib/supabase/like";

type Admin = ReturnType<typeof createAdminClient>;

/** The address as the opt-out list keys it (lib/invites). */
function addressHash(address: string): string | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return key ? inviteAddressHash(address.trim().toLowerCase(), key) : null;
}

/**
 * Has this address really written to this creator? True when the intake put a
 * delivery from it into a room. Null when it could not be read: callers fail closed.
 */
export async function hasWrittenToCreator(admin: Admin, creatorId: string, chatId: string, address: string): Promise<boolean | null> {
  const { data: room, error: roomError } = await admin.from("inbound_emails").select("id").eq("chat_id", chatId).limit(1);
  if (roomError) return null;
  if (room?.length) return true;
  const { data, error } = await admin
    .from("inbound_emails")
    .select("id")
    .eq("creator_id", creatorId)
    .ilike("sender_email", escapeLikePattern(address))
    .not("chat_id", "is", null)
    .limit(1);
  return error ? null : Boolean(data?.length);
}

/** The two stored facts behind a first contact, or null when they can't be read. */
export async function firstContactHistory(admin: Admin, creatorId: string, address: string): Promise<{ alreadySent: boolean; optedOut: boolean } | null> {
  const hash = addressHash(address);
  if (!hash) return null;
  const { data: stop, error: stopError } = await admin.from("invite_opt_outs").select("address_hash").eq("address_hash", hash).maybeSingle();
  const { data: rooms, error: roomsError } = await admin
    .from("deal_chats")
    .select("id")
    .eq("creator_id", creatorId)
    .is("company_id", null)
    .ilike("sender_email", escapeLikePattern(address));
  if (stopError || roomsError) {
    log.error("first_contact.read_failed", { creator_id: creatorId, error: stopError ?? roomsError });
    return null;
  }
  const { data: sent, error: sentError } = await admin
    .from("messages")
    .select("id")
    .in("chat_id", (rooms ?? []).map((r) => r.id))
    .eq("sender_id", creatorId)
    // Anything queued, sent or still being retried. A permanent failure reached nobody.
    .in("relay_status", ["queued", "processing", "sent", "failed_retryable"])
    .limit(1);
  if (sentError) {
    log.error("first_contact.read_failed", { creator_id: creatorId, error: sentError });
    return null;
  }
  return { alreadySent: Boolean(sent?.length), optedOut: Boolean(stop) };
}

/** The "stop emails" link for an address, the same list as the join invites use. */
export function firstContactStopLink(address: string): string | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const hash = addressHash(address);
  return key && hash ? stopUrl(siteUrl(), stopToken(hash, key)) : null;
}
