/**
 * The Model Context Protocol, as much of it as a read-only tool server needs
 * (CLAUDE.md §46): JSON-RPC 2.0 over Streamable HTTP, answered with plain
 * JSON (no event stream, no session). Pure and transport-free, so it is
 * unit-tested directly (protocol.test.ts); the HTTP route (app/mcp/route.ts)
 * does authentication and hands each message here.
 *
 * Spec: https://modelcontextprotocol.io/specification/2025-11-25
 */

export const SUPPORTED_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"] as const;
export const LATEST_VERSION = SUPPORTED_VERSIONS[0];

export type JsonSchema = Record<string, unknown>;

export type ToolAnnotations = {
  title: string;
  readOnlyHint: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
  openWorldHint?: boolean;
};

export type ToolDefinition = {
  name: string;
  title: string;
  description: string;
  inputSchema: JsonSchema;
  annotations: ToolAnnotations;
};

/** A tool failure the person can act on, returned as a tool result with isError (not a protocol error). */
export class ToolError extends Error {}

export type Tool<Ctx> = {
  definition: ToolDefinition;
  run: (args: Record<string, unknown>, ctx: Ctx) => Promise<unknown>;
};

export type JsonRpcId = string | number;

export type JsonRpcResponse =
  | { jsonrpc: "2.0"; id: JsonRpcId | null; result: unknown }
  | { jsonrpc: "2.0"; id: JsonRpcId | null; error: { code: number; message: string; data?: unknown } };

export const RPC = {
  parseError: -32700,
  invalidRequest: -32600,
  methodNotFound: -32601,
  invalidParams: -32602,
  internalError: -32603,
} as const;

function error(id: JsonRpcId | null, code: number, message: string): JsonRpcResponse {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

/** The version to answer with: the client's when we speak it, else our newest (the spec's rule). */
export function negotiateVersion(requested: unknown): string {
  return typeof requested === "string" && (SUPPORTED_VERSIONS as readonly string[]).includes(requested) ? requested : LATEST_VERSION;
}

export type ServerInfo = { name: string; title: string; version: string; instructions: string };

/** Result of handling one HTTP body: a JSON-RPC response, or nothing (a notification: answer 202). */
export type HandleResult = { response: JsonRpcResponse } | { accepted: true };

/**
 * Handle one JSON-RPC message. `body` is the parsed HTTP body. Batches were
 * removed from the protocol in 2025-06-18, so an array is refused.
 */
export async function handleMessage<Ctx>(
  body: unknown,
  tools: readonly Tool<Ctx>[],
  ctx: Ctx,
  info: ServerInfo,
  onToolError?: (name: string, error: unknown) => void,
): Promise<HandleResult> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { response: error(null, RPC.invalidRequest, "Send one JSON-RPC 2.0 message per request.") };
  }
  const msg = body as { jsonrpc?: unknown; id?: unknown; method?: unknown; params?: unknown };
  if (msg.jsonrpc !== "2.0") return { response: error(null, RPC.invalidRequest, "jsonrpc must be \"2.0\".") };

  const hasId = typeof msg.id === "string" || typeof msg.id === "number";
  // A response from the client (to a request we never send) or a notification: nothing to answer.
  if (!hasId) return { accepted: true };
  const id = msg.id as JsonRpcId;
  if (typeof msg.method !== "string") return { accepted: true };
  const params = (msg.params && typeof msg.params === "object" ? msg.params : {}) as Record<string, unknown>;

  switch (msg.method) {
    case "initialize":
      return {
        response: {
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: negotiateVersion(params.protocolVersion),
            capabilities: { tools: { listChanged: false } },
            serverInfo: { name: info.name, title: info.title, version: info.version },
            instructions: info.instructions,
          },
        },
      };
    case "ping":
      return { response: { jsonrpc: "2.0", id, result: {} } };
    case "tools/list":
      return { response: { jsonrpc: "2.0", id, result: { tools: tools.map((t) => t.definition) } } };
    case "tools/call": {
      const name = params.name;
      const tool = tools.find((t) => t.definition.name === name);
      if (!tool) return { response: error(id, RPC.invalidParams, `Unknown tool: ${String(name)}`) };
      const args = params.arguments;
      if (args !== undefined && (typeof args !== "object" || args === null || Array.isArray(args))) {
        return { response: error(id, RPC.invalidParams, "arguments must be an object.") };
      }
      try {
        const value = await tool.run((args ?? {}) as Record<string, unknown>, ctx);
        return { response: { jsonrpc: "2.0", id, result: toolResult(value) } };
      } catch (e) {
        if (e instanceof ToolError) {
          return { response: { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: e.message }], isError: true } } };
        }
        onToolError?.(tool.definition.name, e);
        return {
          response: {
            jsonrpc: "2.0",
            id,
            result: { content: [{ type: "text", text: "Green Light could not finish this request. Try again in a minute." }], isError: true },
          },
        };
      }
    }
    default:
      return { response: error(id, RPC.methodNotFound, `Method not found: ${msg.method}`) };
  }
}

/** A tool's value as MCP content: the JSON as text (every client reads it) and as structuredContent. */
export function toolResult(value: unknown) {
  const structured = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : { value };
  return { content: [{ type: "text", text: JSON.stringify(structured, null, 1) }], structuredContent: structured };
}

// --- argument readers (each throws a ToolError Claude can relay) -----------------

export function readString(args: Record<string, unknown>, key: string, opts: { required?: boolean; max: number }): string | null {
  const v = args[key];
  if (v === undefined || v === null || v === "") {
    if (opts.required) throw new ToolError(`"${key}" is required.`);
    return null;
  }
  if (typeof v !== "string") throw new ToolError(`"${key}" must be text.`);
  const s = v.trim();
  if (opts.required && !s) throw new ToolError(`"${key}" is required.`);
  if (s.length > opts.max) throw new ToolError(`"${key}" is too long (at most ${opts.max} characters).`);
  return s || null;
}

export function readEnum<T extends string>(args: Record<string, unknown>, key: string, allowed: readonly T[], opts: { required?: boolean; fallback?: T } = {}): T | null {
  const v = args[key];
  if (v === undefined || v === null || v === "") {
    if (opts.required) throw new ToolError(`"${key}" is required. Use one of: ${allowed.join(", ")}.`);
    return opts.fallback ?? null;
  }
  if (typeof v !== "string" || !(allowed as readonly string[]).includes(v)) throw new ToolError(`"${key}" must be one of: ${allowed.join(", ")}.`);
  return v as T;
}

export function readNumber(args: Record<string, unknown>, key: string, opts: { min: number; max: number; integer?: boolean }): number | null {
  const v = args[key];
  if (v === undefined || v === null || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n) || n < opts.min || n > opts.max || (opts.integer && !Number.isInteger(n))) {
    throw new ToolError(`"${key}" must be ${opts.integer ? "a whole number" : "a number"} from ${opts.min} to ${opts.max}.`);
  }
  return n;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function readUuid(args: Record<string, unknown>, key: string): string {
  const v = args[key];
  if (typeof v !== "string" || !UUID.test(v)) throw new ToolError(`"${key}" must be a deal id as returned by list_my_deals.`);
  return v.toLowerCase();
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function readDate(args: Record<string, unknown>, key: string): string | null {
  const v = args[key];
  if (v === undefined || v === null || v === "") return null;
  if (typeof v !== "string" || !DAY.test(v) || Number.isNaN(Date.parse(`${v}T00:00:00Z`))) throw new ToolError(`"${key}" must be a date like 2027-01-05.`);
  return v;
}

export function readCountries(args: Record<string, unknown>, key: string): string[] {
  const v = args[key];
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.length > 20) throw new ToolError(`"${key}" must be a list of up to 20 two-letter country codes, like ["EG","SA"].`);
  const out = v.map((c) => (typeof c === "string" ? c.trim().toUpperCase() : ""));
  if (out.some((c) => !/^[A-Z]{2}$/.test(c))) throw new ToolError(`"${key}" must hold two-letter country codes, like "EG" or "SA".`);
  return [...new Set(out)];
}
