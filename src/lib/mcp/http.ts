import "server-only";

import { siteUrl } from "@/lib/constants/site";
import { publicOrigin } from "./oauth-core";

/**
 * Small helpers shared by the connector's routes (CLAUDE.md §46).
 *
 * The OAuth discovery, registration and token endpoints answer any origin
 * (CORS *) because browser-based MCP clients such as the MCP Inspector call
 * them directly. They take no cookies, so this exposes nothing a session
 * protects.
 */

export const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "authorization, content-type, mcp-protocol-version, mcp-session-id",
  "access-control-expose-headers": "www-authenticate, mcp-session-id",
  "access-control-max-age": "86400",
} as const;

export function originFor(request: Request): string {
  return publicOrigin(new URL(request.url).origin, siteUrl());
}

export function json(body: unknown, init: { status?: number; headers?: Record<string, string> } = {}): Response {
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...CORS_HEADERS, ...init.headers },
  });
}

export function preflight(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

/** Reads a body up to `max` bytes; null when it is larger. */
export async function readBody(request: Request, max: number): Promise<string | null> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > max) return null;
  const text = await request.text();
  return Buffer.byteLength(text) > max ? null : text;
}
