import { protectedResourceMetadata } from "@/lib/mcp/oauth-core";
import { json, originFor, preflight } from "@/lib/mcp/http";

/** RFC 9728: where the Claude connector's sign-in lives (CLAUDE.md §46). Public. */
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return json(protectedResourceMetadata(originFor(request)), { headers: { "cache-control": "public, max-age=300" } });
}

export const OPTIONS = preflight;
