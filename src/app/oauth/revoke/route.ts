import { revokeByToken } from "@/lib/mcp/oauth-server";
import { json, preflight, readBody } from "@/lib/mcp/http";

/** RFC 7009 token revocation for the Claude connector (§46). Always 200, as the RFC asks. */
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const text = await readBody(request, 8_192);
  const token = text ? new URLSearchParams(text).get("token") : null;
  if (token && token.length <= 2048) await revokeByToken(token).catch(() => undefined);
  return json({});
}

export const OPTIONS = preflight;
