import "server-only";

import { log } from "@/lib/log";

/**
 * Cloudflare Turnstile, server side. Enabled only when TURNSTILE_SECRET_KEY is
 * set (and the matching NEXT_PUBLIC_TURNSTILE_SITE_KEY for the widget); with
 * neither set the check is skipped, so a deployment without keys behaves as
 * before. When it IS enabled it fails closed: a missing token, a failed
 * verification or an unreachable Cloudflare all refuse the request.
 *
 * Verified before anything is looked up or created, so a bot gets no
 * account-existence signal and costs no database write.
 */
export function turnstileEnabled(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY);
}

export async function verifyTurnstile(formData: FormData, remoteIp?: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  const token = String(formData.get("cf-turnstile-response") ?? "");
  if (!token || token.length > 2048) return false;
  const body = new URLSearchParams({ secret, response: token });
  if (remoteIp) body.set("remoteip", remoteIp);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: controller.signal,
    });
    if (!res.ok) return false;
    const json = (await res.json()) as { success?: boolean };
    return json.success === true;
  } catch (error) {
    log.warn("turnstile.verify_failed", { error });
    return false;
  } finally {
    clearTimeout(timer);
  }
}
