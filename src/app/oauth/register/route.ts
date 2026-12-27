import { readRegistration, signClient } from "@/lib/mcp/oauth-core";
import { clientKey } from "@/lib/mcp/oauth-server";
import { json, preflight, readBody } from "@/lib/mcp/http";

/**
 * RFC 7591 Dynamic Client Registration for the Claude connector (§44).
 * Stateless: the client id is the signed registration, so nothing is stored
 * here and the directory's traffic cannot fill a table. Only Claude's own
 * callback and loopback addresses can be registered (oauth-core.ts).
 */
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const key = clientKey();
  if (!key) return json({ error: "temporarily_unavailable", error_description: "The connector is not configured on this server." }, { status: 503 });
  const text = await readBody(request, 16_384);
  if (text === null) return json({ error: "invalid_client_metadata", error_description: "The registration is too large." }, { status: 400 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ error: "invalid_client_metadata", error_description: "The body must be JSON." }, { status: 400 });
  }
  const result = readRegistration(body);
  if (!result.ok) return json({ error: result.error, error_description: result.description }, { status: 400 });
  return json(
    {
      client_id: signClient(key, result.client),
      client_id_issued_at: result.client.iat,
      client_name: result.client.client_name,
      redirect_uris: result.client.redirect_uris,
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      scope: "read",
    },
    { status: 201 },
  );
}

export const OPTIONS = preflight;
