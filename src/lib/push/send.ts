import "server-only";

import { log } from "@/lib/log";
import { buildPushRequest, cleanVapidKey, derivePublicKey, type PushSubscriptionKeys, type VapidConfig } from "./webpush";

/**
 * Sends one encrypted Web Push message. Like every other optional integration
 * here (WhatsApp, NVIDIA, Resend), it degrades quietly: unconfigured or failed
 * delivery returns a typed result, never throws into the deal-creation path.
 *
 * `gone: true` marks a 404/410 from the push service — the subscription is
 * dead and the caller should delete that row (notify.ts does).
 */
export type PushSendResult = { ok: true } | { ok: false; gone: boolean; reason: string };

const DEFAULT_SUBJECT = "mailto:support@greenlightadvs.com";

export function pushConfigured(): boolean {
  return Boolean(process.env.VAPID_PRIVATE_KEY);
}

/** The public key devices must subscribe with: always derived from the private key. */
export function vapidPublicKeyForClients(): string | null {
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!privateKey) return null;
  try {
    return derivePublicKey(cleanVapidKey(privateKey));
  } catch (error) {
    log.error("push.key_invalid", { error });
    return null;
  }
}

function vapidConfig(): VapidConfig | null {
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!privateKey) {
    log.warnOnce("push.unconfigured", { missing: "VAPID_PRIVATE_KEY" });
    return null;
  }
  const publicKey = vapidPublicKeyForClients();
  if (!publicKey) return null;
  return { publicKey, privateKey: cleanVapidKey(privateKey), subject: process.env.VAPID_SUBJECT || DEFAULT_SUBJECT };
}

export async function sendPush(sub: PushSubscriptionKeys, payload: string): Promise<PushSendResult> {
  const vapid = vapidConfig();
  if (!vapid) return { ok: false, gone: false, reason: "not configured" };

  let request;
  try {
    request = buildPushRequest(sub, payload, vapid);
  } catch (error) {
    log.error("push.encrypt_failed", { error });
    return { ok: false, gone: false, reason: "encrypt failed" };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(request.endpoint, {
      method: "POST",
      headers: request.headers,
      // Copy into a plain Uint8Array: a Node Buffer is ArrayBufferLike-generic
      // under TS 5.7 and doesn't match BodyInit directly.
      body: Uint8Array.from(request.body),
      signal: controller.signal,
      // A push service answers 201 directly; never follow a redirect elsewhere.
      redirect: "manual",
    });
    if (response.ok) return { ok: true };
    // VapidPkHashMismatch: the subscription belongs to a different VAPID key
    // (rotated since). It can never succeed, so treat it as dead and let the
    // device create a fresh one.
    const staleKey = response.status === 400 && (await response.clone().text().catch(() => "")).includes("VapidPkHashMismatch");
    const gone = response.status === 404 || response.status === 410 || staleKey;
    if (!gone) {
      // Apple/FCM/Mozilla answer with a short machine reason (e.g. BadJwtToken).
      // It carries no user data, so log a bounded copy to tell failures apart.
      const reasonText = await response.text().then((t) => t.slice(0, 200), () => "");
      log.error("push.send_failed", { status: response.status, push_service_reason: reasonText });
    }
    return { ok: false, gone, reason: `push service returned ${response.status}` };
  } catch (error) {
    log.error("push.send_error", { error });
    return { ok: false, gone: false, reason: "network error" };
  } finally {
    clearTimeout(timeout);
  }
}
