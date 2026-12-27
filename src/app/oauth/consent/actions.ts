"use server";

import { cookies } from "next/headers";
import { requireProfile } from "@/lib/auth";
import { PENDING_COOKIE, redirectWith, verifyPending } from "@/lib/mcp/oauth-core";
import { ConnectorNotReady, accountBlock, clientKey, createGrant } from "@/lib/mcp/oauth-server";
import { log } from "@/lib/log";

/**
 * The person's answer on /oauth/consent (§46). Both actions return the
 * address to go to rather than redirecting, because the site's CSP has
 * form-action 'self' and the answer goes back to Claude's own address; the
 * page then moves the browser there. The pending request is read from its
 * signed cookie and spent either way, so one request gets one answer.
 */
export type ConsentResult = { redirect: string } | { error: "expired" | "not_ready" | "failed" | "blocked"; reason?: string };

async function takePending() {
  const key = clientKey();
  const jar = await cookies();
  const pending = key ? verifyPending(key, jar.get(PENDING_COOKIE)?.value) : null;
  jar.delete({ name: PENDING_COOKIE, path: "/oauth" });
  return pending;
}

export async function allowConnection(): Promise<ConsentResult> {
  const profile = await requireProfile();
  const pending = await takePending();
  if (!pending) return { error: "expired" };
  const block = accountBlock(profile);
  if (block) return { error: "blocked", reason: block };
  try {
    const code = await createGrant(profile.id, pending);
    return { redirect: redirectWith(pending.redirectUri, { code, state: pending.state }) };
  } catch (error) {
    if (error instanceof ConnectorNotReady) return { error: "not_ready" };
    log.error("mcp_oauth.allow_failed", { error });
    return { error: "failed" };
  }
}

export async function denyConnection(): Promise<ConsentResult> {
  await requireProfile();
  const pending = await takePending();
  if (!pending) return { error: "expired" };
  return { redirect: redirectWith(pending.redirectUri, { error: "access_denied", error_description: "The person cancelled.", state: pending.state }) };
}
