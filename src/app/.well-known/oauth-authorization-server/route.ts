import { authorizationServerMetadata } from "@/lib/mcp/oauth-core";
import { json, originFor, preflight } from "@/lib/mcp/http";

/** RFC 8414 authorization server metadata for the Claude connector (CLAUDE.md §44). Public. */
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return json(authorizationServerMetadata(originFor(request)), { headers: { "cache-control": "public, max-age=300" } });
}

export const OPTIONS = preflight;
