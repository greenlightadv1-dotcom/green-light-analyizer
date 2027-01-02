import { strict as assert } from "node:assert";
import { createECDH, randomBytes } from "node:crypto";
import { beforeEach, test } from "node:test";

// Loaded through ./register.mjs (see the "test" script): the real intake.ts,
// with Supabase, the evaluator, the security check and WhatsApp replaced by
// the in-memory fakes in ./fakes.mjs. The fakes model storage, not Postgres
// concurrency — that is scripts/claim-concurrency-pg.sh.
import { processInboundEmail } from "../intake.ts";
import { normalizeInboundEmail } from "../parse.ts";
import { CONTENT_FETCH_RETRYABLE_PREFIX, STALE_CLAIM_MS, processingMarker } from "../claim.ts";
import { webhookResponseFor } from "../webhook-response.ts";
import type { ReceivedFetchResult } from "../received.ts";
import { ALIAS, EMAIL_ID, RFC_MESSAGE_ID, receivedEmail, webhookPayload } from "../fixtures/resend.ts";
import { SimulatedKill, reset, state } from "./fakes.mjs";

/** §5.3 intake, end to end through the real orchestration (review Findings 2–3). */

const PHONE = "01012345678";
const SENDER = "deals@brand.example";
const BODY = `Hi! We'd like a dedicated video sponsorship. Budget $1,500. Call ${PHONE}.`;

type Row = Record<string, unknown>;
const db = state.db as Record<string, Row[]>;

let logs: string[] = [];
const realConsole = { info: console.info, warn: console.warn, error: console.error };
beforeEach(() => {
  reset();
  logs = [];
  for (const level of ["info", "warn", "error"] as const) {
    console[level] = (...args: unknown[]) => void logs.push(args.map(String).join(" "));
  }
  db.profiles.push({
    id: "creator-1",
    role: "creator",
    banned_at: null,
    subscription_plan: "Starter",
    subscription_expires_at: "2099-01-01T00:00:00.000Z",
    whatsapp_number: null,
    whatsapp_notifications_enabled: false,
    inbound_alias: ALIAS,
    previous_inbound_alias: null,
  });
});
process.on("exit", () => Object.assign(console, realConsole));

let fetchCalls = 0;
const content = (over: Record<string, unknown> = {}) => async (id: string): Promise<ReceivedFetchResult> => {
  fetchCalls++;
  return { ok: true, attempts: 1, email: receivedEmail({ id, html: null, text: BODY, ...over }) };
};
const failing = (retryable: boolean) => async (): Promise<ReceivedFetchResult> => {
  fetchCalls++;
  return { ok: false, retryable, reason: retryable ? "HTTP 503" : "HTTP 404", status: retryable ? 503 : 404, attempts: 1 };
};
beforeEach(() => void (fetchCalls = 0));

const meta = (over: Record<string, unknown> = {}) => normalizeInboundEmail(webhookPayload(over));
const inbound = () => db.inbound_emails.find((r) => r.provider_message_id === EMAIL_ID)!;
const offerMessages = () => db.messages.filter((m) => !String(m.message_text).startsWith("Deal Co-Pilot"));
/** Make the existing claim look as if its function died this long ago. */
const ageClaim = (ms: number) => void (inbound().detail = processingMarker(Date.now() - ms));

function assertLogsClean() {
  const all = logs.join("\n");
  for (const secret of [PHONE, "Budget", SENDER, ALIAS, "dedicated video sponsorship"]) {
    assert.ok(!all.includes(secret), `log leaked ${JSON.stringify(secret)}:\n${all}`);
  }
}
const events = () => logs.map((l) => JSON.parse(l).event as string);

test("a delivery is fetched, masked, stored and marked processed", async () => {
  const deadlineAt = Date.now() + 52_000;
  const outcome = await processInboundEmail(meta(), { fetchContent: content(), deadlineAt });

  assert.equal(outcome.status, "processed");
  assert.equal(webhookResponseFor(outcome.status).httpStatus, 200);
  assert.equal(db.deal_chats.length, 1);
  assert.equal(db.deal_chats[0].offered_amount, 1500);
  assert.equal(offerMessages().length, 1);
  assert.ok(!String(offerMessages()[0].message_text).includes(PHONE), "masked before storage");
  assert.equal(db.violation_logs.length, 1);
  assert.equal(inbound().status, "processed");
  assert.equal(inbound().chat_id, db.deal_chats[0].id);
  assert.ok(!JSON.stringify(inbound()).includes("Budget"), "no body in the audit row");
  assert.equal(state.evaluations[0].options?.deadlineAt, deadlineAt, "the evaluator gets the request deadline");
  assertLogsClean();
});

test("a creator without a subscription still gets the offer analysed (free tier, 2027-01-02)", async () => {
  db.profiles[0].subscription_expires_at = null;
  const counted: string[] = [];
  const outcome = await processInboundEmail(meta(), { fetchContent: content(), limit: async (action) => (counted.push(action), true) });
  assert.notEqual(outcome.status, "rejected");
  assert.equal(db.deal_chats.length, 1);
  assert.equal(state.evaluations.length, 1);
  assert.ok(counted.includes("inbound_offer_free"), "the free daily limit is counted");
});

test("over the free daily limit, a creator without a subscription has the offer held, not analysed", async () => {
  db.profiles[0].subscription_expires_at = "2020-01-01T00:00:00.000Z";
  const outcome = await processInboundEmail(meta(), { fetchContent: content(), limit: async (action) => action !== "inbound_offer_free" });
  assert.equal(outcome.status, "rejected");
  assert.equal(outcome.detail, "held: free daily limit of new offers reached");
  assert.equal(db.deal_chats.length, 0);
  assert.equal(state.evaluations.length, 0);
});

test("a subscribed creator is never counted against the free daily limit", async () => {
  const counted: string[] = [];
  await processInboundEmail(meta(), { fetchContent: content(), limit: async (action) => (counted.push(action), true) });
  assert.ok(!counted.includes("inbound_offer_free"));
  assert.equal(db.deal_chats.length, 1);
});

test("the platform's own copy of a relayed reply is not an offer", async () => {
  const outcome = await processInboundEmail(meta({ from: "Green Light <deals@greenlightadvs.com>" }), {
    fetchContent: content({ from: "Green Light <deals@greenlightadvs.com>" }),
  });
  assert.equal(outcome.status, "rejected");
  assert.equal(db.deal_chats.length, 0);
});

test("a normal duplicate delivery is acknowledged without any work", async () => {
  await processInboundEmail(meta(), { fetchContent: content() });
  const outcome = await processInboundEmail(meta(), { fetchContent: content() });
  assert.equal(outcome.detail, "duplicate delivery ignored");
  assert.equal(webhookResponseFor(outcome.status).httpStatus, 200);
  assert.equal(fetchCalls, 1);
  assert.equal(db.deal_chats.length, 1);
  assert.equal(state.evaluations.length, 1);
});

test("a retryable fetch failure answers 500, and the redelivery reclaims and finishes", async () => {
  const first = await processInboundEmail(meta(), { fetchContent: failing(true) });
  assert.equal(first.status, "failed");
  assert.equal(webhookResponseFor(first.status).httpStatus, 500);
  assert.ok(String(inbound().detail).startsWith(CONTENT_FETCH_RETRYABLE_PREFIX));

  const second = await processInboundEmail(meta(), { fetchContent: content() });
  assert.equal(second.status, "processed");
  assert.equal(db.deal_chats.length, 1);
  assert.ok(events().includes("inbound.claim_reclaimed"));
  assertLogsClean();
});

test("a permanent fetch failure is a 200 rejection, logged at error level", async () => {
  const outcome = await processInboundEmail(meta(), { fetchContent: failing(false) });
  assert.equal(outcome.status, "rejected");
  assert.equal(webhookResponseFor(outcome.status).httpStatus, 200);
  const line = logs.map((l) => JSON.parse(l)).find((l) => l.event === "inbound.content_fetch_failed");
  assert.equal(line.level, "error");
  assert.equal(line.retryable, false);
  assertLogsClean();
});

test("a live processing claim is not touched: 503, nothing fetched or written", async () => {
  // Another execution claimed it a moment ago and is still working.
  db.inbound_emails.push({ id: "x", provider_message_id: EMAIL_ID, status: "failed", detail: processingMarker(Date.now() - 5_000), chat_id: null });

  const outcome = await processInboundEmail(meta(), { fetchContent: content() });
  assert.equal(outcome.status, "in_progress");
  assert.equal(webhookResponseFor(outcome.status).httpStatus, 503);
  assert.equal(fetchCalls, 0);
  assert.equal(db.deal_chats.length, 0);
  assert.equal(inbound().status, "failed", "in_progress is never written to the row");
  assert.ok(events().includes("inbound.claim_in_progress"));
  assertLogsClean();
});

test("a stale processing claim with no progress is recovered into a fresh room", async () => {
  db.inbound_emails.push({ id: "x", provider_message_id: EMAIL_ID, status: "failed", detail: processingMarker(Date.now() - STALE_CLAIM_MS - 1_000), chat_id: null });

  const outcome = await processInboundEmail(meta(), { fetchContent: content() });
  assert.equal(outcome.status, "processed");
  assert.equal(db.deal_chats.length, 1);
  assert.equal(offerMessages().length, 1);
  const reclaimed = logs.map((l) => JSON.parse(l)).find((l) => l.event === "inbound.claim_reclaimed");
  assert.equal(reclaimed.reason, "stale_claim");
  assert.equal(reclaimed.had_room, false);
  assertLogsClean();
});

test("two concurrent redeliveries of one stale claim: exactly one processes", async () => {
  db.inbound_emails.push({ id: "x", provider_message_id: EMAIL_ID, status: "failed", detail: processingMarker(Date.now() - 10 * 60_000), chat_id: null });

  const outcomes = await Promise.all([
    processInboundEmail(meta(), { fetchContent: content() }),
    processInboundEmail(meta(), { fetchContent: content() }),
  ]);
  assert.deepEqual(outcomes.map((o) => o.status).sort(), ["in_progress", "processed"]);
  assert.equal(fetchCalls, 1);
  assert.equal(db.deal_chats.length, 1);
  assert.equal(state.evaluations.length, 1, "one paid evaluation");
});

test("killed after the room was created: recovery reuses the room, no second evaluation or alert", async () => {
  // Dies writing the opening summary — after the room and its checkpoint.
  state.killWhen = (table: string, op: string, row: Row | undefined) =>
    table === "messages" && op === "insert" && String(row?.message_text).startsWith("Deal Co-Pilot");
  await assert.rejects(processInboundEmail(meta(), { fetchContent: content() }), SimulatedKill);
  assert.equal(db.deal_chats.length, 1);
  assert.equal(inbound().chat_id, db.deal_chats[0].id, "checkpoint recorded the room");
  assert.ok(String(inbound().detail).startsWith("processing since "), "left looking live");

  // The provider's next attempt, inside the window: told to come back.
  state.killWhen = null;
  assert.equal((await processInboundEmail(meta(), { fetchContent: content() })).status, "in_progress");

  // A later attempt, after the function must have died.
  ageClaim(STALE_CLAIM_MS + 1_000);
  const recovered = await processInboundEmail(meta(), { fetchContent: content() });
  assert.equal(recovered.status, "processed");
  assert.equal(recovered.detail, "recovered an interrupted delivery into its deal room");
  assert.equal(db.deal_chats.length, 1, "no duplicate room");
  assert.equal(offerMessages().length, 1, "offer stored once");
  assert.equal(state.evaluations.length, 1, "not evaluated twice");
  assert.equal(state.notifications, 1, "not alerted twice");
  assertLogsClean();
});

test("killed after the offer was stored: recovery does not store it again", async () => {
  // Dies writing the violation log — after the offer message.
  state.killWhen = (table: string) => table === "violation_logs";
  await assert.rejects(processInboundEmail(meta(), { fetchContent: content() }), SimulatedKill);
  assert.equal(offerMessages().length, 1);
  assert.equal(db.violation_logs.length, 0);

  state.killWhen = null;
  ageClaim(STALE_CLAIM_MS + 1_000);
  const recovered = await processInboundEmail(meta(), { fetchContent: content() });
  assert.equal(recovered.status, "processed");
  assert.equal(offerMessages().length, 1, "the earlier write is recognised, not repeated");
  assert.equal(db.violation_logs.length, 1, "the missing violation log is written");
  assert.equal(db.violation_logs[0].message_id, offerMessages()[0].id);
});

test("killed after everything but the final status: recovery adds nothing", async () => {
  // Dies on the last write, the one that marks the row processed.
  state.killWhen = (table: string, op: string, row: Row | undefined) =>
    table === "inbound_emails" && op === "update" && row?.status === "processed";
  await assert.rejects(processInboundEmail(meta(), { fetchContent: content() }), SimulatedKill);

  state.killWhen = null;
  ageClaim(STALE_CLAIM_MS + 1_000);
  await processInboundEmail(meta(), { fetchContent: content() });
  assert.equal(db.deal_chats.length, 1);
  assert.equal(offerMessages().length, 1);
  assert.equal(db.violation_logs.length, 1);
  assert.equal(inbound().status, "processed");
});

test("residual race: killed between creating the room and recording it", async () => {
  // The one window the checkpoint cannot close: the room exists, the claim
  // row does not know about it. Recovery then falls back to the open-thread
  // lookup (same creator, same sender, not paid), which finds that room —
  // so no duplicate room here. A duplicate *is* possible if the room was
  // marked paid before recovery ran; that, and a missing opening summary, is
  // the documented residual (CLAUDE.md §5).
  state.killWhen = (table: string, op: string, row: Row | undefined) =>
    table === "inbound_emails" && op === "update" && row !== undefined && "chat_id" in row && !("status" in row);
  await assert.rejects(processInboundEmail(meta(), { fetchContent: content() }), SimulatedKill);
  assert.equal(db.deal_chats.length, 1);
  assert.equal(inbound().chat_id ?? null, null);

  state.killWhen = null;
  ageClaim(STALE_CLAIM_MS + 1_000);
  const recovered = await processInboundEmail(meta(), { fetchContent: content() });
  assert.equal(recovered.status, "processed");
  assert.equal(db.deal_chats.length, 1, "threading found the orphaned room");
  assert.equal(offerMessages().length, 1);
  assert.equal(state.evaluations.length, 1);
});

test("unknown aliases and missing email ids cost no fetch", async () => {
  const unknown = await processInboundEmail(meta({ received_for: ["nobody.zzzz@analyze.greenlightadvs.com"] }), { fetchContent: content() });
  assert.equal(unknown.status, "unknown_alias");
  const noId = await processInboundEmail(normalizeInboundEmail({ type: "email.received", data: { from: SENDER, received_for: [ALIAS] } }), { fetchContent: content() });
  assert.equal(noId.status, "rejected");
  assert.equal(fetchCalls, 0);
});

test("the recorded room wins even when the thread lookup can no longer find it", async () => {
  // Same crash point as above, but by the time recovery runs the room has
  // been moved to 'paid', which the open-thread lookup excludes. Only the
  // checkpointed chat_id keeps recovery from opening a second room.
  state.killWhen = (table: string, op: string, row: Row | undefined) =>
    table === "messages" && op === "insert" && String(row?.message_text).startsWith("Deal Co-Pilot");
  await assert.rejects(processInboundEmail(meta(), { fetchContent: content() }), SimulatedKill);
  db.deal_chats[0].deal_status = "paid";

  state.killWhen = null;
  ageClaim(STALE_CLAIM_MS + 1_000);
  await processInboundEmail(meta(), { fetchContent: content() });
  assert.equal(db.deal_chats.length, 1, "no second room");
  assert.equal(offerMessages()[0].chat_id, db.deal_chats[0].id);
});

// --- D4: Gmail forwarding confirmation ----------------------------------------

const GMAIL_SUBJECT = "(#123456789) Gmail Forwarding Confirmation - Receive Mail from creator@mail.example";
const GMAIL_BODY =
  "creator@mail.example has requested to automatically forward mail to your email address.\n" +
  "Confirmation code: 123456789\n" +
  "To allow creator@mail.example to automatically forward mail to your address, please click the link below to confirm the request:\n" +
  "https://mail-settings.google.com/mail/vf-%5Bexample%5D";

test("a Gmail forwarding confirmation opens no room, runs no evaluation and sends no alert", async () => {
  const realFetch = globalThis.fetch;
  let outboundFetches = 0;
  globalThis.fetch = (async () => {
    outboundFetches++;
    throw new Error("no outbound request may be made — the link is never visited");
  }) as typeof fetch;
  try {
    const gmail = { from: "Gmail Team <forwarding-noreply@google.com>", subject: GMAIL_SUBJECT };
    const outcome = await processInboundEmail(meta(gmail), {
      fetchContent: content({ ...gmail, text: GMAIL_BODY, headers: {} }),
    });
    assert.equal(outcome.status, "rejected");
    assert.equal(webhookResponseFor(outcome.status).httpStatus, 200, "acknowledged, not retried");
    assert.equal(db.deal_chats.length, 0);
    assert.equal(db.messages.length, 0);
    assert.equal(state.evaluations.length, 0);
    assert.equal(state.notifications, 0);
    assert.equal(outboundFetches, 0);
    assert.equal(inbound().status, "rejected");
    assert.equal(inbound().detail, "gmail forwarding confirmation");
    assert.equal(inbound().creator_id, "creator-1");
    assert.equal(inbound().subject, GMAIL_SUBJECT, "kept so the held panel can show the code");
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("a link-format Gmail confirmation (no code in the subject) opens no room and stores the link path", async () => {
  const path = "/mail/vf-%5BANGjdJ8Qw-nWhIndnwtTk4QIH0SW-L6qAPb8GMV19U7BCDsPwqnG666x5%5D-ujhk7zXgdEBW7SeUshwWzZ2wDKc";
  const gmail = { from: "forwarding-noreply@google.com", subject: "(Gmail Forwarding Confirmation - Receive Mail from creator@mail.example" };
  const outcome = await processInboundEmail(meta(gmail), {
    fetchContent: content({ ...gmail, text: `creator@mail.example has requested to automatically forward mail to your email\naddress x.\n\nhttps://mail-settings.google.com${path}\n`, headers: {} }),
  });
  assert.equal(outcome.status, "rejected");
  assert.equal(db.deal_chats.length, 0);
  assert.equal(state.evaluations.length, 0);
  assert.equal(inbound().detail, `gmail forwarding confirmation|${path}|creator@mail.example`);
});

test("a Gmail confirmation pushes to the creator's own devices, and never contacts Google", async () => {
  const p256 = () => {
    const ecdh = createECDH("prime256v1");
    ecdh.generateKeys();
    return ecdh;
  };
  const realFetch = globalThis.fetch;
  const realKey = process.env.VAPID_PRIVATE_KEY;
  const device = (profile_id: string) => ({
    id: `sub-${profile_id}`,
    profile_id,
    endpoint: `https://fcm.googleapis.com/fcm/send/${profile_id}`,
    p256dh: p256().getPublicKey().toString("base64url"),
    auth: randomBytes(16).toString("base64url"),
  });
  const called: string[] = [];
  process.env.VAPID_PRIVATE_KEY = p256().getPrivateKey().toString("base64url").padStart(43, "A");
  db.push_subscriptions = [device("creator-1"), device("creator-2")];
  globalThis.fetch = (async (url: unknown) => {
    called.push(String(url));
    return new Response(null, { status: 201 });
  }) as typeof fetch;
  try {
    const gmail = { from: "forwarding-noreply@google.com", subject: GMAIL_SUBJECT };
    await processInboundEmail(meta(gmail), { fetchContent: content({ ...gmail, text: GMAIL_BODY, headers: {} }) });
    for (let i = 0; i < 100 && called.length === 0; i++) await new Promise((r) => setTimeout(r, 5));
    assert.deepEqual(called, ["https://fcm.googleapis.com/fcm/send/creator-1"]);
    assert.equal(state.notifications, 0, "no deal alert");
  } finally {
    globalThis.fetch = realFetch;
    if (realKey === undefined) delete process.env.VAPID_PRIVATE_KEY;
    else process.env.VAPID_PRIVATE_KEY = realKey;
    delete db.push_subscriptions;
  }
});

test("a 'confirmation' that failed DKIM is not trusted and goes through the normal screen", async () => {
  const forged = { from: "forwarding-noreply@google.com", subject: GMAIL_SUBJECT };
  await processInboundEmail(meta(forged), {
    fetchContent: content({ ...forged, text: GMAIL_BODY, authentication: { spf: "pass", dkim: "fail", dmarc: "fail" } }),
  });
  assert.notEqual(inbound().detail, "gmail forwarding confirmation");
});

test("a real offer from another sender with a look-alike subject is still a deal", async () => {
  const lookalike = { subject: "(#123456789) Gmail Forwarding Confirmation" };
  const outcome = await processInboundEmail(meta(lookalike), { fetchContent: content(lookalike) });
  assert.equal(outcome.status, "processed");
  assert.equal(db.deal_chats.length, 1);
});

// Role mailboxes (support@, privacy@ …): diagnosed in docs/EMAIL_FORWARDING_DIAGNOSTIC.md.
const roleMeta = () => meta({ to: ["support@greenlightadvs.com"], received_for: [], subject: "Need help" });

test("mail to support@ is forwarded to the operator inbox, with no deal room", async () => {
  const sent: { to: string; subject: string; text: string; replyTo: string }[] = [];
  const out = await processInboundEmail(roleMeta(), {
    fetchContent: content({ text: "Please help with my account." }),
    forwardTo: "ops@operator.example",
    sendForward: async (m) => (sent.push(m), { ok: true }),
  });
  assert.equal(out.status, "processed");
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, "ops@operator.example");
  assert.equal(sent[0].replyTo, SENDER);
  assert.match(sent[0].subject, /^\[support\] /);
  assert.match(sent[0].text, /Please help with my account\./);
  assert.equal(db.deal_chats.length, 0);
  assert.equal(inbound().status, "processed");
});

test("without an operator inbox, role mail is recorded and logged, never silently dropped", async () => {
  const out = await processInboundEmail(roleMeta(), { fetchContent: content(), forwardTo: null, sendForward: async () => assert.fail("must not send") });
  assert.equal(out.status, "rejected");
  assert.match(String(inbound().detail), /ROLE_MAILBOX_FORWARD_TO is not set/);
  assert.ok(logs.some((l) => l.includes("inbound.role_mailbox_unrouted")));
  assert.equal(fetchCalls, 0);
});

test("a failed forward is recorded as an error", async () => {
  const out = await processInboundEmail(roleMeta(), { fetchContent: content(), forwardTo: "ops@operator.example", sendForward: async () => ({ ok: false, error: "Resend returned 403" }) });
  assert.equal(out.status, "rejected");
  assert.ok(logs.some((l) => l.includes("inbound.role_mailbox_forward_failed")));
});

test("YouTube review: a room priced on verified YouTube geography does not store the model's reasoning", async () => {
  const { summaryMessage, YOUTUBE_REASONING_NOTE } = await import("../intake.ts");
  const evaluation = {
    risk: "yellow",
    recommended_price_usd: 300,
    price_range_usd: { low: 250, high: 350 },
    reasoning: "The sponsor targets Egypt and Algeria, about 46% of the creator's verified audience.",
    engine: "model",
    risk_capped: false,
  } as unknown as Parameters<typeof summaryMessage>[0];

  const withYoutube = summaryMessage(evaluation, 500, "", true);
  assert.ok(!withYoutube.includes("46%"), "YouTube-derived figure stored");
  assert.ok(withYoutube.includes(YOUTUBE_REASONING_NOTE));
  assert.ok(withYoutube.includes("Recommended: $300"));

  const withoutYoutube = summaryMessage(evaluation, 500, "", false);
  assert.ok(withoutYoutube.includes("46%"), "reasoning kept when no YouTube data was used");
});

// --- newsletters never become deals ------------------------------------------

import { ACCOUNT_MAIL_DETAIL, CLASSIFIER_UNAVAILABLE_DETAIL } from "../held.ts";
import { EXPRESSVPN_NO_HEADERS, EXPRESSVPN_STYLE, PERSONAL_AR, PERSONAL_EN, SUNO_STYLE, type MailFixture } from "../fixtures/newsletters.ts";

const asDelivery = (m: MailFixture) => ({
  meta: meta({ from: m.from, subject: m.subject }),
  fetch: content({ from: m.from, subject: m.subject, text: m.text, html: null, headers: { from: m.from, ...m.headers } }),
});

for (const [name, mail] of [["Suno-style newsletter", SUNO_STYLE], ["ExpressVPN-style promo", EXPRESSVPN_STYLE]] as const) {
  test(`${name}: no deal, and no model call is spent (the pre-filter runs first)`, async () => {
    const d = asDelivery(mail);
    const out = await processInboundEmail(d.meta, { fetchContent: d.fetch });
    assert.equal(out.status, "rejected");
    assert.equal(db.deal_chats.length, 0);
    assert.equal(db.messages.length, 0);
    assert.equal(state.classifications.length, 0, "the classifier was not called");
    assert.equal(state.evaluations.length, 0, "no evaluation was spent");
    assert.equal(state.notifications, 0, "no alert was sent");
    // The audit row carries a score, which is what makes the held panel show it to the creator.
    assert.equal(inbound().spam_score, 0);
    assert.match(String(inbound().detail), /screened out/);
  });
}

test("a promo that arrives with every header stripped is still not a deal (sender subdomain + the AI check)", async () => {
  const d = asDelivery(EXPRESSVPN_NO_HEADERS);
  const out = await processInboundEmail(d.meta, { fetchContent: d.fetch });
  assert.equal(out.status, "rejected");
  assert.equal(db.deal_chats.length, 0);
});

test("a newsletter that slips past every rule is stopped by the AI classification", async () => {
  state.classify = () => ({ category: "newsletter", reason: "A product announcement sent to a list.", payment_offered: false, deliverable_named: false });
  const d = asDelivery({ ...PERSONAL_EN, from: "Friendly Team <team@plain-brand.example>", subject: "Our summer product update", text: "Hello creators, here is what is new at Plain Brand this summer, including our new tools and a few tips to get the most from them.", headers: {} });
  const out = await processInboundEmail(d.meta, { fetchContent: d.fetch });
  assert.equal(out.status, "rejected");
  assert.equal(state.classifications.length, 1);
  assert.equal(state.evaluations.length, 0);
  assert.equal(db.deal_chats.length, 0);
  assert.match(String(inbound().detail), /classified as newsletter/);
});

test("an editor selling their service to the creator opens no deal and costs no AI call", async () => {
  const d = asDelivery({ ...PERSONAL_EN, from: "Editor <editor.freelance@gmail.com>", subject: "تعاون مونتاج شورتس", text: "أهلاً، أنا مونتير وبتابع قناتك. دي نماذج من شغلي، وأقدر أعمل تجربة مجانية على فيديو من عندك.", headers: {} });
  const out = await processInboundEmail(d.meta, { fetchContent: d.fetch });
  assert.equal(out.status, "rejected");
  assert.equal(state.classifications.length, 0, "held before the paid classifier");
  assert.equal(state.evaluations.length, 0);
  assert.equal(db.deal_chats.length, 0);
  assert.match(String(inbound().detail), /classified as service_pitch/);
  assert.notEqual(inbound().spam_score, null, "scored, so the held panel lists it");
});

test("a brand's rep writing from Gmail is still a deal when the content is a real offer", async () => {
  const d = asDelivery({ ...PERSONAL_EN, from: "Sara <sara.brandrep@gmail.com>", headers: {} });
  const out = await processInboundEmail(d.meta, { fetchContent: d.fetch });
  assert.equal(out.status, "processed");
  assert.equal(db.deal_chats.length, 1);
});

test("an 'offer' that names no brand is held, not opened as a deal", async () => {
  state.classify = () => ({ category: "personal_offer", reason: "Asks for a promotion.", payment_offered: false, deliverable_named: true, brand_named: false });
  const d = asDelivery(PERSONAL_EN);
  const out = await processInboundEmail(d.meta, { fetchContent: d.fetch });
  assert.equal(out.status, "rejected");
  assert.equal(db.deal_chats.length, 0);
  assert.match(String(inbound().detail), /names no brand/);
  assert.notEqual(inbound().spam_score, null, "listed in the held panel");
});

test("a clip channel asking to re-upload the creator's streams opens no deal", async () => {
  const d = asDelivery({ ...PERSONAL_EN, from: "Clips <clips.channel@gmail.com>", subject: "طلب إذن", text: "السلام عليكم، أنا صاحب قناة لقطات، أحب أنزل مقاطع من بثوثك مع ذكر اسمك ورابط قناتك. هل تسمح لي بذلك؟", headers: {} });
  const out = await processInboundEmail(d.meta, { fetchContent: d.fetch });
  assert.equal(out.status, "rejected");
  assert.equal(state.classifications.length, 0);
  assert.equal(db.deal_chats.length, 0);
});

test("if the AI cannot classify, no deal is created (fail closed) and the creator is told it was unchecked", async () => {
  state.classify = () => {
    throw new Error("NVIDIA call failed");
  };
  const d = asDelivery(PERSONAL_EN);
  const out = await processInboundEmail(d.meta, { fetchContent: d.fetch });
  assert.equal(out.status, "rejected");
  assert.equal(db.deal_chats.length, 0);
  assert.equal(state.evaluations.length, 0);
  assert.equal(inbound().detail, CLASSIFIER_UNAVAILABLE_DETAIL);
  assert.notEqual(inbound().spam_score, null, "scored, so the held panel lists it");
  assert.ok(events().includes("inbound.classify_failed"));
});

test("a genuine English offer becomes a deal with its explicit amount and deliverable", async () => {
  const d = asDelivery(PERSONAL_EN);
  const out = await processInboundEmail(d.meta, { fetchContent: d.fetch });
  assert.equal(out.status, "processed");
  assert.equal(db.deal_chats.length, 1);
  assert.equal(db.deal_chats[0].offered_amount, 1200);
  assert.equal(db.deal_chats[0].sponsorship_type, "video_dedicated");
  assert.equal(state.classifications.length, 1);
  assert.equal(state.evaluations.length, 1);
});

test("a genuine Arabic offer becomes a deal; the Arabic-Indic amount is read", async () => {
  const d = asDelivery(PERSONAL_AR);
  const out = await processInboundEmail(d.meta, { fetchContent: d.fetch });
  assert.equal(out.status, "processed");
  assert.equal(db.deal_chats.length, 1);
  assert.equal(db.deal_chats[0].offered_amount, 800);
});

test("an offer that names no payment and no deliverable gets neither: both stay empty", async () => {
  state.classify = () => ({ category: "personal_offer", reason: "Asks to talk about a collaboration.", payment_offered: false, deliverable_named: false });
  const d = asDelivery({ ...PERSONAL_EN, text: "Hi Karim, we love your channel and would like to talk about working together. Our app costs $4.54 per month for subscribers. Are you free for a call?" });
  const out = await processInboundEmail(d.meta, { fetchContent: d.fetch });
  assert.equal(out.status, "processed");
  assert.equal(db.deal_chats[0].offered_amount, null);
  assert.equal(db.deal_chats[0].sponsorship_type, null);
});

test("a figure the AI calls payment is still ignored when no payment wording sits next to it", async () => {
  state.classify = () => ({ category: "personal_offer", reason: "x", payment_offered: true, deliverable_named: true });
  const d = asDelivery({ ...PERSONAL_EN, text: "Hi Karim, we would like a dedicated video. Our product is on sale from $4.54 per month, save 61% today." });
  await processInboundEmail(d.meta, { fetchContent: d.fetch });
  assert.equal(db.deal_chats[0].offered_amount, null);
});

test("a new mailing from a sender whose room nobody answered is filtered, not added to the room", async () => {
  const first = asDelivery(PERSONAL_EN);
  await processInboundEmail(first.meta, { fetchContent: first.fetch });
  assert.equal(db.deal_chats.length, 1);
  const before = db.messages.length;

  const promo = asDelivery({ ...PERSONAL_EN, subject: "Missing you", text: "We miss you! Here is what is new this week.", headers: { "list-unsubscribe": "<https://brand.example/u>" } });
  const out = await processInboundEmail(normalizeInboundEmail(webhookPayload({ email_id: "e2e00000-0000-4000-8000-000000000003", from: PERSONAL_EN.from, subject: "Missing you" })), { fetchContent: promo.fetch });
  assert.equal(out.status, "rejected");
  assert.equal(db.messages.length, before, "nothing added to the room, so no notification");
});

test("a sign-in code mail is never stored, notified or listed, and its subject is cleared", async () => {
  const d = asDelivery({ ...PERSONAL_EN, from: "Meta <security@account.meta.example>", subject: "استخدم 12345678 للعودة إلى حسابك", text: "رمز الدخول 12345678", headers: {} });
  const out = await processInboundEmail(d.meta, { fetchContent: d.fetch });
  assert.equal(out.status, "rejected");
  assert.equal(db.deal_chats.length, 0);
  assert.equal(db.messages.length, 0);
  assert.equal(state.classifications.length, 0);
  assert.equal(inbound().subject, null);
  assert.equal(inbound().spam_score, null, "no score, so the held panel leaves it out");
  assert.equal(inbound().detail, ACCOUNT_MAIL_DETAIL);
});

test("a sponsor with an open thread is not cut off when their follow-up carries a List-Unsubscribe header", async () => {
  const first = asDelivery(PERSONAL_EN);
  await processInboundEmail(first.meta, { fetchContent: first.fetch });
  assert.equal(db.deal_chats.length, 1);
  const classifiedBefore = state.classifications.length;

  const follow = asDelivery({ ...PERSONAL_EN, subject: "Re: dedicated integration", text: "Following up: can you confirm the date for the video?", headers: { "list-unsubscribe": "<https://brightwave-agency.example/u>" } });
  const second = await processInboundEmail(normalizeInboundEmail(webhookPayload({ email_id: "e2e00000-0000-4000-8000-000000000002", from: PERSONAL_EN.from, subject: "Re: dedicated integration" })), { fetchContent: follow.fetch });
  assert.equal(second.status, "processed");
  assert.equal(db.deal_chats.length, 1, "continued the same thread");
  assert.equal(state.classifications.length, classifiedBefore, "a continuing thread is not classified again");
});

/** 0068: the email's Message-ID is kept so the creator's answer threads onto it. */

test("the email's Message-ID and earlier ids are kept for the reply's threading", async () => {
  const headers = {
    from: "Brand Team <deals@brand.example>",
    "message-id": "<reply-2@mail.brand.example>",
    references: "<first@mail.brand.example> <relay-1@greenlightadvs.com>",
    "in-reply-to": "<relay-1@greenlightadvs.com>",
  };
  const outcome = await processInboundEmail(meta(), { fetchContent: content({ headers }) });
  assert.equal(outcome.status, "processed");
  assert.equal(inbound().rfc_message_id, "<reply-2@mail.brand.example>");
  assert.equal(inbound().rfc_references, "<first@mail.brand.example> <relay-1@greenlightadvs.com>");
});

test("without a Message-ID header, the webhook's message_id is the anchor", async () => {
  const outcome = await processInboundEmail(meta(), { fetchContent: content() });
  assert.equal(outcome.status, "processed");
  assert.equal(inbound().rfc_message_id, RFC_MESSAGE_ID);
  assert.equal(inbound().rfc_references ?? null, null);
});

test("a database without 0068 still takes the offer", async () => {
  state.rejectUpdate = (table, patch) => table === "inbound_emails" && "rfc_message_id" in patch;
  const outcome = await processInboundEmail(meta(), { fetchContent: content() });
  assert.equal(outcome.status, "processed");
  assert.equal(db.deal_chats.length, 1);
  assert.equal(inbound().status, "processed");
  assert.ok(events().includes("inbound.thread_anchor_not_saved"));
  assertLogsClean();
});
