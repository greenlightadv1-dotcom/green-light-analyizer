import { exchangeCode, refreshTokens } from "@/lib/mcp/oauth-server";
import { json, preflight, readBody } from "@/lib/mcp/http";

/**
 * The Claude connector's token endpoint (§44): swaps a one-time code for
 * tokens, and rotates a refresh token. Form-encoded, as RFC 6749 and
 * Anthropic's connector docs require. Errors use RFC 6749 codes
 * (invalid_grant for a dead refresh token).
 */
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const text = await readBody(request, 16_384);
  if (text === null) return json({ error: "invalid_request", error_description: "The request is too large." }, { status: 400 });
  const type = request.headers.get("content-type") ?? "";
  let form: URLSearchParams;
  if (type.includes("application/json")) {
    // Not required by the spec; accepted so a JSON-only client gets a real answer.
    try {
      form = new URLSearchParams(Object.entries(JSON.parse(text) as Record<string, string>).map(([k, v]) => [k, String(v)]));
    } catch {
      return json({ error: "invalid_request", error_description: "The body could not be read." }, { status: 400 });
    }
  } else {
    form = new URLSearchParams(text);
  }
  const grant = form.get("grant_type");
  const result =
    grant === "authorization_code" ? await exchangeCode(form) : grant === "refresh_token" ? await refreshTokens(form) : null;
  if (!result) return json({ error: "unsupported_grant_type", error_description: "grant_type must be authorization_code or refresh_token." }, { status: 400 });
  if ("error" in result) return json({ error: result.error, error_description: result.error_description }, { status: result.status });
  return json(result, { headers: { pragma: "no-cache" } });
}

export const OPTIONS = preflight;
