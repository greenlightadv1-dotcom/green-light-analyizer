import "server-only";

import { createElement, type ReactElement } from "react";
import { render } from "@react-email/render";
import {
  CreatorOutreach,
  type CreatorOutreachProps,
} from "@/components/emails/CreatorOutreach";
import { JoinInvite, type JoinInviteProps } from "@/components/emails/JoinInvite";
import {
  SystemNotification,
  type SystemNotificationProps,
} from "@/components/emails/SystemNotification";
import { fromAddress, isPlatformSender } from "./email/from";

/**
 * Resend dispatcher for the React Email templates in src/components/emails.
 *
 * Separate from src/lib/email/outbound.ts: that module relays a creator's
 * in-app reply to a company as the masked-chat identity (§6) and must never
 * take an arbitrary `from`. This module sends a different category of mail —
 * outreach and system notifications — but both now send from the same
 * verified identity, via fromAddress() in ./email/from. It used to default to
 * Resend's shared `onboarding@resend.dev` sandbox sender, which is restricted
 * to the account owner's own address and carries none of this domain's SPF or
 * DKIM: every outreach and notification would have been rejected or filed as
 * spam once real creators were on the platform.
 *
 * Same "degrade quietly" contract as outbound.ts: a missing key or a failed
 * send returns a typed error, never throws — a notification failing must
 * never be the reason the caller's own action fails.
 */

export type SendResult =
  | { ok: true; providerId: string | null }
  | { ok: false; error: string };

const TIMEOUT_MS = 15_000;

async function sendRenderedEmail({
  to,
  from,
  subject,
  element,
  headers,
}: {
  to: string;
  from?: string;
  subject: string;
  element: ReactElement;
  /** Extra mail headers (none of the current senders need one). */
  headers?: Record<string, string>;
}): Promise<SendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { ok: false, error: "RESEND_API_KEY is not configured" };
  }

  let html: string;
  let text: string;
  try {
    [html, text] = await Promise.all([
      render(element),
      render(element, { plainText: true }),
    ]);
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? `template render failed: ${error.message}` : "template render failed",
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from: from ?? fromAddress(),
        to: [to],
        subject,
        html,
        text,
        ...(headers ? { headers } : {}),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      return {
        ok: false,
        error: `Resend returned ${response.status}${detail ? `: ${detail.slice(0, 200)}` : ""}`,
      };
    }

    const payload = (await response.json().catch(() => null)) as { id?: string } | null;
    return { ok: true, providerId: payload?.id ?? null };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "send failed",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function sendCreatorOutreach({
  to,
  from,
  ...props
}: CreatorOutreachProps & { to: string; from?: string }): Promise<SendResult> {
  return sendRenderedEmail({
    to,
    from,
    subject: `${props.campaignTitle} — $${props.offerAmountUsd.toLocaleString("en-US")} offer`,
    element: createElement(CreatorOutreach, props),
  });
}

export async function sendSystemNotification({
  to,
  from,
  ...props
}: SystemNotificationProps & { to: string; from?: string }): Promise<SendResult> {
  return sendRenderedEmail({
    to,
    from,
    subject: props.title,
    element: createElement(SystemNotification, props),
  });
}

/**
 * "Invite to join" (lib/invites/server.ts). Sent as "<member> via Green Light"
 * from the platform's address, so it reads as a person's note. No
 * List-Unsubscribe header: that header marks mail as bulk, and these are
 * one-to-one invitations; the email body carries its own "stop invitations"
 * link (/invite/stop), which writes the same opt-out list.
 */
export async function sendJoinInviteEmail({
  to,
  subject,
  fromName,
  ...props
}: JoinInviteProps & { to: string; subject: string; fromName: string }): Promise<SendResult> {
  // Optional own address for invitations (e.g. invite@greenlightadvs.com),
  // only ever on the platform's verified domain; otherwise the usual sender.
  const inviteFrom = process.env.INVITE_FROM_ADDRESS;
  const base = inviteFrom && isPlatformSender(inviteFrom) ? inviteFrom : fromAddress();
  const address = base.match(/<([^>]+)>/)?.[1] ?? base.trim();
  return sendRenderedEmail({
    to,
    from: `"${fromName}" <${address}>`,
    subject,
    element: createElement(JoinInvite, props),
  });
}
