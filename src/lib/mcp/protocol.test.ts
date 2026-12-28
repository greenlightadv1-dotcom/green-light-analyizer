import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { LATEST_VERSION, ToolError, handleMessage, negotiateVersion, readCountries, readUuid, type Tool } from "./protocol.ts";

const INFO = { name: "green-light", title: "Green Light", version: "1.0.0", instructions: "test" };

const echo: Tool<{ user: string }> = {
  definition: {
    name: "echo",
    title: "Echo",
    description: "Echoes",
    inputSchema: { type: "object", properties: { text: { type: "string" } } },
    annotations: { title: "Echo", readOnlyHint: true },
  },
  async run(args, ctx) {
    if (args.text === "fail") throw new ToolError("Nope, and here is why.");
    if (args.text === "crash") throw new Error("secret internals");
    return { text: args.text, user: ctx.user };
  },
};

const call = (body: unknown) => handleMessage(body, [echo], { user: "u1" }, INFO);

test("initialize negotiates the version and declares tools", async () => {
  const r = await call({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {} } });
  assert.ok("response" in r && "result" in r.response);
  const result = r.response.result as { protocolVersion: string; capabilities: { tools: unknown }; serverInfo: { name: string } };
  assert.equal(result.protocolVersion, "2025-06-18");
  assert.ok(result.capabilities.tools);
  assert.equal(result.serverInfo.name, "green-light");
  assert.equal(negotiateVersion("1999-01-01"), LATEST_VERSION);
});

test("notifications and responses are accepted without an answer", async () => {
  assert.deepEqual(await call({ jsonrpc: "2.0", method: "notifications/initialized" }), { accepted: true });
});

test("tools/list returns the definitions; tools/call runs with the caller's context", async () => {
  const list = await call({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  assert.ok("response" in list && "result" in list.response);
  assert.equal((list.response.result as { tools: { name: string }[] }).tools[0].name, "echo");

  const ok = await call({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "echo", arguments: { text: "hi" } } });
  assert.ok("response" in ok && "result" in ok.response);
  const res = ok.response.result as { structuredContent: { user: string }; isError?: boolean };
  assert.equal(res.structuredContent.user, "u1");
  assert.equal(res.isError, undefined);
});

test("a tool's own error is shown; an unexpected one is not", async () => {
  const fail = await call({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "echo", arguments: { text: "fail" } } });
  assert.ok("response" in fail && "result" in fail.response);
  const f = fail.response.result as { isError: boolean; content: { text: string }[] };
  assert.equal(f.isError, true);
  assert.match(f.content[0].text, /here is why/);

  const crash = await call({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "echo", arguments: { text: "crash" } } });
  assert.ok("response" in crash && "result" in crash.response);
  const c = crash.response.result as { isError: boolean; content: { text: string }[] };
  assert.equal(c.isError, true);
  assert.doesNotMatch(c.content[0].text, /secret/);
});

test("unknown methods, unknown tools and batches are refused", async () => {
  const m = await call({ jsonrpc: "2.0", id: 6, method: "resources/list" });
  assert.ok("response" in m && "error" in m.response && m.response.error.code === -32601);
  const t = await call({ jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "nope" } });
  assert.ok("response" in t && "error" in t.response);
  const b = await call([{ jsonrpc: "2.0", id: 8, method: "ping" }]);
  assert.ok("response" in b && "error" in b.response);
});

test("argument readers give actionable messages", () => {
  assert.throws(() => readUuid({ deal_id: "x" }, "deal_id"), /list_my_deals/);
  assert.deepEqual(readCountries({ c: ["eg", "SA", "EG"] }, "c"), ["EG", "SA"]);
  assert.throws(() => readCountries({ c: ["Egypt"] }, "c"), /two-letter/);
});

// The directory review needs every tool to carry a title and a readOnlyHint or
// destructiveHint. Phase 1 is read-only by the owner's decision, with one
// write (§47): save_my_style, which saves the creator's own style profile.
// tools.ts imports server-only modules, so this reads its source.
test("every connector tool has a title and the right hint; the only writes are the style and the creator's own Content Plan", () => {
  const src = readFileSync(new URL("./tools.ts", import.meta.url), "utf8");
  const names = [...src.matchAll(/^\s+name: "([a-z_]+)",$/gm)].map((m) => m[1]);
  assert.deepEqual(names, [
    "analyze_on_green_light",
    "list_my_deals",
    "get_deal",
    "suggest_reply",
    "get_my_content_stats",
    "get_my_content_plan",
    "save_my_style",
    "get_my_style",
    "add_to_content_plan",
    "update_content_plan_item",
    "delete_content_plan_item",
  ]);
  const readOnly = [...src.matchAll(/annotations: \{ title: "[^"]+", readOnlyHint: true/g)];
  assert.equal(readOnly.length, names.length - 4);
  const writes = [...src.matchAll(/annotations: \{ title: "[^"]+", readOnlyHint: false, destructiveHint: false/g)];
  assert.equal(writes.length, 2);
  assert.match(src, /annotations: \{ title: "Add to my content plan", readOnlyHint: false, destructiveHint: false/);
  assert.match(src, /annotations: \{ title: "Save my content style to Green Light", readOnlyHint: false, destructiveHint: false/);
  // The tools that can overwrite or delete the creator's plan say so, and the
  // only delete is of one plan item the creator confirmed.
  const destructive = [...src.matchAll(/annotations: \{ title: "([^"]+)", readOnlyHint: false, destructiveHint: true/g)].map((m) => m[1]);
  assert.deepEqual(destructive, ["Edit an item in my content plan", "Delete an item from my content plan"]);
  assert.equal([...src.matchAll(/\.delete\(\)/g)].length, 1);
  assert.match(src, /args\.confirmed_by_creator !== true/);
  for (const name of names) assert.ok(name.length <= 64);
  // Nothing a tool receives or returns is logged.
  assert.doesNotMatch(src, /\blog\./);
  // Verified YouTube Analytics country percentages never leave through a tool.
  assert.doesNotMatch(src, /verified_top_countries/);
  // Offer analysis and pricing stay on the site (owner's decision, 2026-12-27):
  // no tool computes a price or returns the factors behind one.
  assert.doesNotMatch(src, /evaluateOffer|offerForecast|worthPrices|runSecurityCheck|analysis\.factors|analysis\.assumptions|analysis\.rangeUsd|analysis\.targetUsd/);
});
