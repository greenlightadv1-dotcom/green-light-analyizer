import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  addressOf,
  answersMessage,
  baseSubject,
  deliveryEvent,
  deliveryTone,
  isAutoReply,
  isReplySubject,
  matchReplies,
  replyText,
  resendTime,
  safeInviteHtml,
  type InviteRecord,
  type ReceivedEmail,
} from "./replies.ts";

const hashOf = (a: string) => `h:${a}`;
const invite = (id: number, address: string, at: string): InviteRecord => ({ id, address_hash: hashOf(address), provider_id: `p${id}`, created_at: at });
const received = (id: string, from: string, at: string, subject = "Hello"): ReceivedEmail => ({ id, from, to: ["deals@greenlightadvs.com"], subject, created_at: at, message_id: null, attachments: 0 });

test("addressOf reads both forms and normalizes like the invite did", () => {
  assert.equal(addressOf("Sara Ali <Sara@Example.COM>"), "sara@example.com");
  assert.equal(addressOf("  sara@example.com "), "sara@example.com");
  assert.equal(addressOf("not an address"), null);
  assert.equal(addressOf(42), null);
});

test("resendTime reads ISO and Postgres text timestamps", () => {
  assert.equal(resendTime("2026-10-09T14:37:40.951Z"), Date.parse("2026-10-09T14:37:40.951Z"));
  assert.equal(resendTime("2026-04-03 22:13:42.674981+00"), Date.parse("2026-04-03T22:13:42.674Z"));
  assert.equal(resendTime("2026-04-03 22:13:42+02:00"), Date.parse("2026-04-03T20:13:42Z"));
  assert.equal(resendTime("yesterday"), null);
});

test("subjects: reply prefixes in English and Arabic", () => {
  assert.equal(baseSubject("Re: RE:  Join   Green Light"), "join green light");
  assert.equal(baseSubject("رد: انضم إلى Green Light"), "انضم إلى green light");
  assert.ok(isReplySubject("Re: x"));
  assert.ok(isReplySubject("رد: x"));
  assert.ok(!isReplySubject("Regarding x"));
});

test("a reply from the invited address matches the newest invite sent before it", () => {
  const invites = [invite(1, "a@x.com", "2026-11-01T10:00:00Z"), invite(2, "a@x.com", "2026-12-20T10:00:00Z"), invite(3, "b@x.com", "2026-12-25T10:00:00Z")];
  const got = matchReplies({
    invites,
    hashOf,
    received: [
      received("r1", "A <A@x.com>", "2026-12-21T09:00:00Z"),
      received("r2", "a@x.com", "2026-11-02T09:00:00Z"),
      received("r3", "b@x.com", "2026-12-24T09:00:00Z"), // before b's invite: not a reply
      received("r4", "stranger@y.com", "2026-12-25T11:00:00Z"),
    ],
  });
  assert.deepEqual(got.map((c) => [c.received.id, c.inviteId, c.basis]), [["r1", 2, "address"], ["r2", 1, "address"]]);
});

test("another address counts only as a subject candidate, and only for Re: subjects", () => {
  const invites = [invite(7, "a@x.com", "2026-12-25T10:00:00Z")];
  const subjects = new Map([[7, "Mona invites you to Green Light"]]);
  const got = matchReplies({
    invites,
    hashOf,
    subjects,
    received: [
      received("r1", "assistant@y.com", "2026-12-25T12:00:00Z", "Re: Mona invites you to Green Light"),
      received("r2", "assistant@y.com", "2026-12-25T12:00:00Z", "Mona invites you to Green Light"),
      received("r3", "assistant@y.com", "2026-12-25T09:00:00Z", "Re: Mona invites you to Green Light"),
    ],
  });
  assert.deepEqual(got.map((c) => [c.received.id, c.basis]), [["r1", "subject"]]);
});

test("answersMessage reads In-Reply-To and References", () => {
  assert.ok(answersMessage({ "in-reply-to": "<ABC@resend.dev>" }, "<abc@resend.dev>"));
  assert.ok(answersMessage({ references: "<x@y> <abc@resend.dev>" }, "abc@resend.dev"));
  assert.ok(!answersMessage({ references: "<x@y>" }, "<abc@resend.dev>"));
  assert.ok(!answersMessage({ "in-reply-to": "<abc@resend.dev>" }, null));
});

test("delivery events map to tones; unknown events are neutral", () => {
  assert.equal(deliveryTone(deliveryEvent("delivered")), "good");
  assert.equal(deliveryTone(deliveryEvent("opened")), "good");
  assert.equal(deliveryTone(deliveryEvent("bounced")), "bad");
  assert.equal(deliveryTone(deliveryEvent("delivery_delayed")), "warn");
  assert.equal(deliveryEvent("something_new"), null);
  assert.equal(deliveryTone(null), "neutral");
});

test("automatic replies are recognised", () => {
  assert.ok(isAutoReply({ "auto-submitted": "auto-replied" }, "Thanks"));
  assert.ok(!isAutoReply({ "auto-submitted": "no" }, "Thanks"));
  assert.ok(isAutoReply({}, "Automatic reply: away"));
  assert.ok(isAutoReply({}, "رد تلقائي"));
  assert.ok(!isAutoReply({}, "Re: your invite"));
});

test("replyText splits the reply from the quoted invite, English and Arabic", () => {
  const en = replyText({ text: "Sounds good, I'll apply today.\n\nOn Thu, 25 Dec 2026 at 10:00, Mona via Green Light <deals@greenlightadvs.com> wrote:\n> Hi" });
  assert.equal(en.fresh, "Sounds good, I'll apply today.");
  assert.match(en.quoted, /^On Thu/);
  const ar = replyText({ text: "شكرا، هقدم النهارده\n\nفي الخميس، 25 ديسمبر 2026 كتب Mona <deals@greenlightadvs.com>:\n> أهلا" });
  assert.equal(ar.fresh, "شكرا، هقدم النهارده");
  const gmailAr = replyText({ text: "تمام\n\n\u202bفي الخميس، ٢٥ ديسمبر ٢٠٢٦ في ١٠:٠٠ ص تمت كتابة ما يلي بواسطة Mona <deals@greenlightadvs.com>:\u202c\n> أهلا" });
  assert.equal(gmailAr.fresh, "تمام");
  const gt = replyText({ text: "ok\n> quoted line\n> another" });
  assert.equal(gt.fresh, "ok");
  assert.equal(gt.quoted, "> quoted line\n> another");
});

test("replyText falls back to the HTML as text, and never returns markup", () => {
  const r = replyText({ text: "", html: "<p>Hello <b>there</b></p><script>alert(1)</script><img src=https://t.example/p.gif>" });
  assert.equal(r.fresh.includes("<"), false);
  assert.match(r.fresh, /Hello there/);
  assert.equal(r.fresh.includes("alert"), false);
});

test("replyText is quick on hostile input", () => {
  const started = Date.now();
  replyText({ text: "x\n".repeat(50_000) + ">".repeat(50_000) });
  replyText({ text: "\n> \n".repeat(20_000) });
  assert.ok(Date.now() - started < 1500);
});

test("safeInviteHtml removes scripts, handlers and link targets, and adds a strict policy", () => {
  const out = safeInviteHtml(`<a href="https://greenlightadvs.com/invite/stop?t=1" onclick="x()">Stop</a><script>alert(1)</script><img src="https://x/y.png" onerror='z()'><form action="/p"><iframe src="https://evil"></iframe>`);
  assert.ok(!/<script/i.test(out));
  assert.ok(!/<iframe/i.test(out));
  assert.ok(!/<form/i.test(out));
  assert.ok(!/\shref=/i.test(out));
  assert.ok(!/onclick|onerror/i.test(out));
  assert.match(out, /default-src 'none'/);
  assert.match(out, /<img src="https:\/\/x\/y.png">/);
});
