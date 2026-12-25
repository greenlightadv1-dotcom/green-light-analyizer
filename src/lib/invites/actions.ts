"use server";

import { requireRole } from "@/lib/auth";
import { consumeRateLimit } from "@/lib/rate-limit";
import { checkInviteMessage, isInviteKind, isInviteLanguage, normalizeInviteEmail } from "./rules";
import { sendEmailInvite } from "./server";

export type JoinInviteState =
  | { ok: true }
  | {
      ok: false;
      code:
        | "bad_email"
        | "bad_input"
        | "too_short"
        | "too_long"
        | "has_link"
        | "rate_limited"
        | "unavailable"
        | "already_invited"
        | "opted_out"
        | "send_failed";
      message?: string;
    };

/**
 * Emails one "invite to join" from the platform's address (lib/invites).
 * Admins only (owner decision, 2026-12-25): anyone else is sent to their
 * dashboard and nothing is emailed. One typed address at a time; there is no
 * list or import. WhatsApp invites never reach the server: the dialog opens
 * wa.me on the member's own phone.
 */
export async function sendJoinInvite(input: {
  kind: unknown;
  language: unknown;
  email: unknown;
  message: unknown;
}): Promise<JoinInviteState> {
  const profile = await requireRole("admin");

  if (!isInviteKind(input.kind) || !isInviteLanguage(input.language)) return { ok: false, code: "bad_input" };
  const email = normalizeInviteEmail(input.email);
  if (!email) return { ok: false, code: "bad_email" };
  const message = checkInviteMessage(input.message);
  if (!message.ok) return { ok: false, code: message.reason };

  const limit = await consumeRateLimit("join_invite", profile.id);
  if (!limit.allowed) return { ok: false, code: "rate_limited", message: limit.message };

  const result = await sendEmailInvite({
    senderId: profile.id,
    inviterName: profile.full_name,
    kind: input.kind,
    language: input.language,
    email,
    message: message.message,
  });
  return result.ok ? { ok: true } : { ok: false, code: result.code };
}
