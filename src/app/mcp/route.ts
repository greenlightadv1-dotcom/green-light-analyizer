import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { SUPPORTED_VERSIONS, handleMessage, RPC } from "@/lib/mcp/protocol";
import { wwwAuthenticate } from "@/lib/mcp/oauth-core";
import { authenticateMcp } from "@/lib/mcp/oauth-server";
import { MCP_TOOLS } from "@/lib/mcp/tools";
import { json, originFor, preflight, readBody } from "@/lib/mcp/http";

/**
 * Green Light's MCP server, the Claude connector (CLAUDE.md §44):
 * https://greenlightadvs.com/mcp, Streamable HTTP, stateless, plain JSON
 * answers. Every request needs a Bearer access token from the connector's own
 * OAuth (oauth-server.ts); without one it answers 401 with the
 * resource_metadata pointer, which is how Claude starts the sign-in.
 *
 * No request or tool output is logged; a log line names the tool at most.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
// analyze_offer waits on the AI engine (50 s deadline) and the sender check.
export const maxDuration = 60;

const INSTRUCTIONS =
  "Green Light is a sponsorship platform for content creators and companies. These read-only tools show the signed-in person's own data: " +
  "offer analysis and fair prices from their connected platform stats, their deal rooms and a suggested reply, and their recent content and Content Plan for planning new content in their own style. " +
  "Nothing is sent, paid or saved through these tools: replies are sent from the deal room on greenlightadvs.com.";

const SERVER_INFO = { name: "green-light", title: "Green Light", version: "1.0.0", instructions: INSTRUCTIONS };

function unauthorized(request: Request, invalid: boolean) {
  return json(
    { error: invalid ? "invalid_token" : "unauthorized", error_description: invalid ? "The access token is not valid. Connect again." : "Sign in to Green Light to use this connector." },
    { status: 401, headers: { "www-authenticate": wwwAuthenticate(originFor(request), invalid ? "invalid_token" : undefined) } },
  );
}

export async function POST(request: Request) {
  const auth = await authenticateMcp(request.headers.get("authorization"));
  if (!auth.ok) {
    if (auth.status === 401) return unauthorized(request, auth.reason === "invalid");
    return json({ jsonrpc: "2.0", id: null, error: { code: RPC.internalError, message: auth.reason } }, { status: auth.status });
  }

  const version = request.headers.get("mcp-protocol-version");
  if (version && !(SUPPORTED_VERSIONS as readonly string[]).includes(version)) {
    return json({ jsonrpc: "2.0", id: null, error: { code: RPC.invalidRequest, message: `Unsupported MCP-Protocol-Version. Supported: ${SUPPORTED_VERSIONS.join(", ")}.` } }, { status: 400 });
  }

  const text = await readBody(request, 256 * 1024);
  if (text === null) return json({ jsonrpc: "2.0", id: null, error: { code: RPC.invalidRequest, message: "The request is too large." } }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ jsonrpc: "2.0", id: null, error: { code: RPC.parseError, message: "The body is not valid JSON." } }, { status: 400 });
  }

  const result = await handleMessage(body, MCP_TOOLS, { profile: auth.caller.profile, admin: createAdminClient() }, SERVER_INFO, (tool, error) =>
    log.error("mcp.tool_failed", { tool, grant_id: auth.caller.grantId, error }),
  );
  if ("accepted" in result) return new Response(null, { status: 202 });
  return json(result.response);
}

/** No server-to-client event stream: the spec's answer is 405. */
export function GET() {
  return new Response(null, { status: 405, headers: { allow: "POST" } });
}

export function DELETE() {
  return new Response(null, { status: 405, headers: { allow: "POST" } });
}

export const OPTIONS = preflight;
