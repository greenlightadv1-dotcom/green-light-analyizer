import { protectedResourceMetadata } from "@/lib/mcp/oauth-core";
import { json, originFor, preflight } from "@/lib/mcp/http";

/** The path form of the metadata (/.well-known/oauth-protected-resource/mcp), which clients probe first. */
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return json(protectedResourceMetadata(originFor(request)), { headers: { "cache-control": "public, max-age=300" } });
}

export const OPTIONS = preflight;
