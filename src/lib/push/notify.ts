import "server-only";

import { after } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { pushConfigured, sendPush } from "./send";
import {
  dailySuggestionCopy,
  dealStatusCopy,
  forwardingConfirmationCopy,
  newDealCopy,
  newMessageCopy,
  pushLang,
  type PushCopy,
  type PushLang,
} from "./copy";

/**
 * Fan a Web Push out to every device a profile enabled notifications on.
 *
 * Fire-and-forget from the event sites (parallel to notifyNewDeal's WhatsApp
 * alert): this never throws — a failed push must not break the action that
 * triggered it. The recipient's language is resolved here from
 * profiles.primary_language, so a caller that only has an id still gets correct
 * copy. Dead subscriptions (404/410) are pruned so a stale device stops being
 * retried. The subscription's existence is the opt-in; nothing else gates it.
 */
export type PushPayload = PushCopy & { url?: string; tag?: string };
type PayloadBuilder = (lang: PushLang) => PushPayload;

export async function pushToProfile(profileId: string, build: PayloadBuilder): Promise<void> {
  if (!pushConfigured()) return;
  try {
    const admin = createAdminClient();
    const { data: subs } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("profile_id", profileId);
    if (!subs || subs.length === 0) return;

    const { data: prof } = await admin
      .from("profiles")
      .select("primary_language")
      .eq("id", profileId)
      .maybeSingle();

    const payload = build(pushLang(prof?.primary_language));
    const json = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url ?? "/dashboard",
      tag: payload.tag,
    });

    const dead: string[] = [];
    const delivered: string[] = [];
    await Promise.all(
      subs.map(async (s) => {
        const result = await sendPush({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth }, json);
        if (result.ok) delivered.push(s.id);
        else if (result.gone) dead.push(s.id);
      }),
    );

    if (dead.length > 0) {
      log.warn("push.subscriptions_pruned", { count: dead.length });
      await admin.from("push_subscriptions").delete().in("id", dead);
    }
    // last_used_at means "the push service accepted a message", not "we tried".
    if (delivered.length > 0) {
      await admin
        .from("push_subscriptions")
        .update({ last_used_at: new Date().toISOString() })
        .in("id", delivered);
    }
  } catch (error) {
    log.error("push.notify_failed", { error });
  }
}

// --- typed helpers for the events (fire-and-forget; pass an id) --------------

/**
 * Runs the send after the response, kept alive by the platform. A bare
 * `void promise` is not enough on Vercel: once a server action or route
 * returns, the function can be frozen before the push leaves, so the
 * notification silently never arrives. `after()` extends the invocation.
 * Outside a request (tests, scripts) it throws, so fall back to running now.
 */
function defer(task: () => Promise<void>): void {
  try {
    after(task);
  } catch {
    void task();
  }
}

export function pushNewDeal(creatorId: string): void {
  defer(() => pushToProfile(creatorId, (lang) => ({ ...newDealCopy(lang), url: "/inbox", tag: "deal" })));
}

/** One tag, so Gmail's repeated confirmations replace each other instead of piling up. */
export function pushForwardingConfirmation(creatorId: string): void {
  defer(() => pushToProfile(creatorId, (lang) => ({
    ...forwardingConfirmationCopy(lang),
    url: "/inbox",
    tag: "gmail-forwarding",
  })));
}

export function pushNewMessage(recipientId: string, chatId: string): void {
  defer(() => pushToProfile(recipientId, (lang) => ({
    ...newMessageCopy(lang),
    url: `/inbox/${chatId}`,
    tag: `chat-${chatId}`,
  })));
}

export function pushDealStatus(recipientId: string, chatId: string, status: string): void {
  defer(() => pushToProfile(recipientId, (lang) => ({
    ...dealStatusCopy(lang, status),
    url: `/inbox/${chatId}`,
    tag: `chat-${chatId}`,
  })));
}

export function pushDailySuggestion(creatorId: string, idea: string): void {
  defer(() => pushToProfile(creatorId, (lang) => ({
    ...dailySuggestionCopy(lang, idea),
    url: "/content",
    tag: "daily-suggestion",
  })));
}

/**
 * A manual announcement from an admin to every subscribed device of the chosen
 * audience. Sent now (the admin is waiting on the page), a few profiles at a
 * time. Returns how many profiles had at least one subscription to try.
 */
export async function pushBroadcast(
  profileIds: readonly string[],
  message: { title: string; body: string; url: string },
): Promise<number> {
  const unique = [...new Set(profileIds)];
  for (let i = 0; i < unique.length; i += 10) {
    await Promise.all(
      unique.slice(i, i + 10).map((id) =>
        pushToProfile(id, () => ({ title: message.title, body: message.body, url: message.url, tag: "announcement" })),
      ),
    );
  }
  return unique.length;
}
