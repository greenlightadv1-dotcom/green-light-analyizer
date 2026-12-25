import { strict as assert } from "node:assert";
import { test } from "node:test";
import { createResendReader, toReceivedEmail, toSentEmail } from "./resend-read.ts";

type Call = { url: string; method: string; auth: string };

function stub(responses: Array<{ status: number; body?: unknown; retryAfter?: string }>) {
  const calls: Call[] = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    calls.push({ url, method: String(init.method), auth: String((init.headers as Record<string, string>).authorization) });
    const r = responses.shift() ?? { status: 500 };
    return new Response(r.body === undefined ? null : JSON.stringify(r.body), {
      status: r.status,
      headers: r.retryAfter ? { "retry-after": r.retryAfter } : {},
    });
  }) as unknown as typeof fetch;
  return { calls, fetchImpl };
}

const noSleep = async () => {};

test("lists sent emails with GET only, the key as a bearer token, and a cursor", async () => {
  const s = stub([{ status: 200, body: { has_more: true, data: [{ id: "a1", to: ["x@y.com"], from: "G <deals@greenlightadvs.com>", subject: "Hi", created_at: "2026-12-25 10:00:00+00", last_event: "delivered", message_id: "<m@r>" }, { nope: 1 }] } }]);
  const r = createResendReader({ apiKey: "re_test", fetchImpl: s.fetchImpl, sleep: noSleep, gapMs: 0 });
  const got = await r.listSent("prev-id");
  assert.ok(got.ok);
  assert.equal(got.value.items.length, 1);
  assert.equal(got.value.items[0].last_event, "delivered");
  assert.equal(got.value.hasMore, true);
  assert.equal(s.calls[0].method, "GET");
  assert.equal(s.calls[0].auth, "Bearer re_test");
  assert.equal(s.calls[0].url, "https://api.resend.com/emails?limit=100&after=prev-id");
});

test("received list sends the start date; bad ids and dates never reach the URL", async () => {
  const s = stub([{ status: 200, body: { has_more: false, data: [] } }]);
  const r = createResendReader({ apiKey: "k", fetchImpl: s.fetchImpl, sleep: noSleep, gapMs: 0 });
  assert.ok((await r.listReceived("2026-12-01")).ok);
  assert.equal(s.calls[0].url, "https://api.resend.com/emails/receiving?limit=100&start_date=2026-12-01");
  assert.equal((await r.listReceived("../x")).ok, false);
  assert.equal((await r.getReceived("../../emails")).ok, false);
  assert.equal((await r.getSent("a/b")).ok, false);
  assert.equal(s.calls.length, 1);
});

test("a 429 is retried once after the wait it asks for; other errors report only the status", async () => {
  const waits: number[] = [];
  const s = stub([{ status: 429, retryAfter: "1" }, { status: 200, body: { id: "e1", from: "a@b.com", html: "<p>x</p>", text: "x", headers: { "in-reply-to": "<m@r>" } } }, { status: 404, body: { message: "secret@addr.com not found" } }]);
  const r = createResendReader({ apiKey: "k", fetchImpl: s.fetchImpl, sleep: async (ms) => { waits.push(ms); }, gapMs: 0 });
  const got = await r.getReceived("e1");
  assert.ok(got.ok);
  assert.equal(got.value.text, "x");
  assert.ok(waits.includes(1000));
  const missing = await r.getSent("e2");
  assert.equal(missing.ok, false);
  if (!missing.ok) {
    assert.equal(missing.status, 404);
    assert.equal(missing.reason.includes("secret"), false);
  }
});

test("no request starts after the deadline", async () => {
  const s = stub([]);
  const r = createResendReader({ apiKey: "k", fetchImpl: s.fetchImpl, sleep: noSleep, deadlineAt: 0, now: () => 1 });
  const got = await r.listSent();
  assert.equal(got.ok, false);
  assert.equal(s.calls.length, 0);
});

test("shapes ignore junk", () => {
  assert.equal(toSentEmail(null), null);
  assert.equal(toReceivedEmail({ id: 3 }), null);
  assert.equal(toReceivedEmail({ id: "r", attachments: [{}, {}] })?.attachments, 2);
});
