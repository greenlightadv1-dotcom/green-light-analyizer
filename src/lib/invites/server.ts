import "server-only";

import { log } from "@/lib/log";
import { sendJoinInviteEmail } from "@/lib/resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/constants/site";
import {
  cleanInviterName,
  inviteSubject,
  joinUrl,
  REINVITE_DAYS,
  stopUrl,
  type InviteKind,
  type InviteLanguage,
} from "./rules";
import { inviteAddressHash, stopToken } from "./tokens";

/**
 * "Invite to join", the server half (rules in rules.ts, tables in migration
 * 0056). Fails closed: if the opt-out list or the invite log cannot be read
 * (for example 0056 is not applied yet), no email is sent, because an invite
 * to someone who asked us to stop is worse than no invite at all.
 */

export type EmailInviteResult =
  | { ok: true }
  | { ok: false; code: "unavailable" | "already_invited" | "opted_out" | "send_failed" };

function key(): string | null {
  return process.env.SUPABASE_SERVICE_ROLE_KEY ?? null;
}

export async function sendEmailInvite(input: {
  senderId: string;
  inviterName: string | null;
  kind: InviteKind;
  language: InviteLanguage;
  email: string;
  message: string;
}): Promise<EmailInviteResult> {
  const k = key();
  if (!k) return { ok: false, code: "unavailable" };
  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return { ok: false, code: "unavailable" };
  }

  const hash = inviteAddressHash(input.email, k);

  const { data: optOut, error: optOutError } = await admin
    .from("invite_opt_outs")
    .select("address_hash")
    .eq("address_hash", hash)
    .maybeSingle();
  if (optOutError) {
    log.warn("invites.unavailable", { step: "opt_out", error: optOutError });
    return { ok: false, code: "unavailable" };
  }
  if (optOut) return { ok: false, code: "opted_out" };

  const since = new Date(Date.now() - REINVITE_DAYS * 86_400_000).toISOString();
  const { count, error: recentError } = await admin
    .from("join_invites")
    .select("id", { count: "exact", head: true })
    .eq("address_hash", hash)
    .gte("created_at", since);
  if (recentError) {
    log.warn("invites.unavailable", { step: "recent", error: recentError });
    return { ok: false, code: "unavailable" };
  }
  if ((count ?? 0) > 0) return { ok: false, code: "already_invited" };

  const base = siteUrl();
  const token = stopToken(hash, k);
  const name = cleanInviterName(input.inviterName);
  const sent = await sendJoinInviteEmail({
    to: input.email,
    subject: inviteSubject(input.kind, input.language, name),
    language: input.language,
    message: input.message,
    inviterName: name,
    ctaUrl: joinUrl(base, input.kind),
    stopUrl: stopUrl(base, token),
    oneClickStopUrl: `${base}/api/invites/stop?t=${encodeURIComponent(token)}`,
  });
  if (!sent.ok) {
    log.error("invites.send_failed", { sender_id: input.senderId, kind: input.kind, error: sent.error });
    return { ok: false, code: "send_failed" };
  }

  const { error: insertError } = await admin.from("join_invites").insert({
    sender_id: input.senderId,
    kind: input.kind,
    address_hash: hash,
    language: input.language,
    provider_id: sent.providerId,
  });
  if (insertError) log.error("invites.log_failed", { sender_id: input.senderId, error: insertError });
  log.info("invites.sent", { sender_id: input.senderId, kind: input.kind, language: input.language });
  return { ok: true };
}

/** Records "stop these invitations" for the address a stop token stands for. */
export async function recordInviteOptOut(addressHash: string): Promise<boolean> {
  try {
    const { error } = await createAdminClient()
      .from("invite_opt_outs")
      .upsert({ address_hash: addressHash }, { onConflict: "address_hash", ignoreDuplicates: true });
    if (error) {
      log.error("invites.opt_out_failed", { error });
      return false;
    }
    return true;
  } catch (error) {
    log.error("invites.opt_out_failed", { error: error instanceof Error ? error.message : String(error) });
    return false;
  }
}

export function inviteKey(): string | null {
  return key();
}
