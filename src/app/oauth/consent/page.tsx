import type { Metadata } from "next";
import { cookies } from "next/headers";
import { requireProfile } from "@/lib/auth";
import { PENDING_COOKIE, redirectHost, verifyPending } from "@/lib/mcp/oauth-core";
import { accountBlock, clientKey } from "@/lib/mcp/oauth-server";
import { ConsentView } from "@/components/claude/ConsentView";

export const metadata: Metadata = { title: "Connect to Claude", robots: { index: false } };
export const dynamic = "force-dynamic";

const PROBLEMS = new Set(["invalid_client", "invalid_request", "not_configured"]);

/**
 * The Allow page of the Claude connector's sign-in (§46). Not public: the
 * proxy sends a signed-out person to /login and back here. The request itself
 * was checked by /oauth/authorize and waits in a signed cookie.
 */
export default async function ConsentPage({ searchParams }: { searchParams: Promise<{ problem?: string }> }) {
  const { problem } = await searchParams;
  const profile = await requireProfile();
  const key = clientKey();
  const pending = key ? verifyPending(key, (await cookies()).get(PENDING_COOKIE)?.value) : null;
  return (
    <ConsentView
      problem={problem && PROBLEMS.has(problem) ? problem : null}
      request={pending ? { clientName: pending.clientName || "Claude", host: redirectHost(pending.redirectUri) } : null}
      account={{ name: profile.full_name || profile.primary_email, email: profile.primary_email }}
      blocked={accountBlock(profile)}
    />
  );
}
