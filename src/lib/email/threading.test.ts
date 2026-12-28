import { strict as assert } from "node:assert";
import { test } from "node:test";

import {
  cleanMessageId,
  parseMessageIds,
  relayFromAddress,
  replyHeaders,
  replySubject,
  stripSubjectPrefixes,
  threadAnchorFromHeaders,
} from "./threading.ts";

test("cleanMessageId keeps one bracketed id and adds brackets when missing", () => {
  assert.equal(cleanMessageId("<abc.123@mail.gmail.com>"), "<abc.123@mail.gmail.com>");
  assert.equal(cleanMessageId("  abc@x.com "), "<abc@x.com>");
  assert.equal(cleanMessageId("not an id"), null);
  assert.equal(cleanMessageId(""), null);
  assert.equal(cleanMessageId(undefined), null);
  assert.equal(cleanMessageId(`<${"a".repeat(300)}@x.com>`), null);
});

test("cleanMessageId never lets a line break through", () => {
  assert.equal(cleanMessageId("<a@b.com>\r\nBcc: victim@x.com"), "<a@b.com>");
  assert.equal(cleanMessageId("a@b.com\r\nBcc: x@y.com"), null);
});

test("parseMessageIds reads a References chain in order without duplicates", () => {
  assert.deepEqual(parseMessageIds("<1@a> <2@a>\r\n <1@a> junk <3@b>"), ["<1@a>", "<2@a>", "<3@b>"]);
  assert.deepEqual(parseMessageIds(null), []);
});

test("thread anchor: own id plus the chain before it", () => {
  const anchor = threadAnchorFromHeaders({
    "message-id": "<3@company.com>",
    references: "<1@company.com> <2@greenlightadvs.com>",
    "in-reply-to": "<2@greenlightadvs.com>",
  });
  assert.equal(anchor.messageId, "<3@company.com>");
  assert.equal(anchor.references, "<1@company.com> <2@greenlightadvs.com>");
});

test("thread anchor falls back to the webhook's message_id", () => {
  const anchor = threadAnchorFromHeaders({}, "<first@company.com>");
  assert.equal(anchor.messageId, "<first@company.com>");
  assert.equal(anchor.references, null);
  assert.deepEqual(threadAnchorFromHeaders(undefined, null), { messageId: null, references: null });
});

test("replyHeaders points at the original and extends the chain", () => {
  assert.deepEqual(replyHeaders("<3@c>", "<1@c> <2@g>"), {
    "In-Reply-To": "<3@c>",
    References: "<1@c> <2@g> <3@c>",
  });
  assert.deepEqual(replyHeaders("<1@c>", null), { "In-Reply-To": "<1@c>", References: "<1@c>" });
  assert.deepEqual(replyHeaders(null, "<1@c>"), {});
});

test("a long chain keeps its root and the newest ids", () => {
  const ids = Array.from({ length: 40 }, (_, i) => `<${i}@c>`);
  const headers = replyHeaders("<last@c>", ids.join(" "));
  const kept = headers.References.split(" ");
  assert.equal(kept.length, 20);
  assert.equal(kept[0], "<0@c>");
  assert.equal(kept[kept.length - 1], "<last@c>");
});

test("subject prefixes are stripped, repeated and in several languages", () => {
  assert.equal(stripSubjectPrefixes("Re: RE: Fwd: Collab offer"), "Collab offer");
  assert.equal(stripSubjectPrefixes("رد: عرض تعاون"), "عرض تعاون");
  assert.equal(stripSubjectPrefixes("AW: Kooperation"), "Kooperation");
  assert.equal(stripSubjectPrefixes("Re[2]: Offer"), "Offer");
  assert.equal(stripSubjectPrefixes("Reel deal for you"), "Reel deal for you");
  assert.equal(stripSubjectPrefixes("Offer\r\nBcc: x@y.com"), "Offer Bcc: x@y.com");
});

test("replySubject answers the company's own subject, or falls back", () => {
  assert.equal(replySubject("Sponsorship for your channel", "FALLBACK"), "Re: Sponsorship for your channel");
  assert.equal(replySubject("Fwd: Re: Sponsorship", "FALLBACK"), "Re: Sponsorship");
  assert.equal(replySubject("  ", "FALLBACK"), "FALLBACK");
  assert.equal(replySubject("Re:", "FALLBACK"), "FALLBACK");
  assert.equal(replySubject(null, "FALLBACK"), "FALLBACK");
});

test("From shows the creator via Green Light, always on the platform address", () => {
  assert.equal(
    relayFromAddress("Green Light <deals@greenlightadvs.com>", "Sara Ali"),
    `"Sara Ali via Green Light" <deals@greenlightadvs.com>`,
  );
  assert.equal(
    relayFromAddress("deals@greenlightadvs.com", "سارة"),
    `"سارة via Green Light" <deals@greenlightadvs.com>`,
  );
});

test("a hostile creator name cannot change the address or add a header", () => {
  const from = relayFromAddress("Green Light <deals@greenlightadvs.com>", `"Evil" <ceo@bank.com>\r\nBcc: x@y.com`);
  assert.ok(from.endsWith("<deals@greenlightadvs.com>"));
  assert.ok(!/[\r\n]/.test(from));
  assert.equal((from.match(/@/g) ?? []).length, 1);
  assert.equal(relayFromAddress("Green Light <deals@greenlightadvs.com>", "  "), "Green Light <deals@greenlightadvs.com>");
});
