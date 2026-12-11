import { strict as assert } from "node:assert";
import { test } from "node:test";
import { HEADLINE_MAX, headlinesForNotifications, messageHeadline } from "./preview.ts";

const ME = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const CHAT = "33333333-3333-4333-8333-333333333333";

test("the headline is the first non-empty line, trimmed", () => {
  assert.equal(messageHeadline("\n\n  Sponsorship offer: Acme  \n\nHello there"), "Sponsorship offer: Acme");
  assert.equal(messageHeadline("a   b\tc"), "a b c");
});

test("a long first line is shortened with an ellipsis", () => {
  const out = messageHeadline("x".repeat(500));
  assert.ok(out);
  assert.equal(out.length, HEADLINE_MAX);
  assert.ok(out.endsWith("…"));
});

test("empty text and the platform's own Co-Pilot summary give no headline", () => {
  assert.equal(messageHeadline(""), null);
  assert.equal(messageHeadline("   \n  "), null);
  assert.equal(messageHeadline("Deal Co-Pilot — GREEN\n\nRecommended: $500"), null);
});

const msg = (text: string, at: string, sender: string | null = null) => ({
  chat_id: CHAT,
  sender_id: sender,
  message_text: text,
  created_at: at,
});

test("an unread notification shows the room's latest headline", () => {
  const out = headlinesForNotifications(
    [{ id: "n1", chat_id: CHAT, read_at: null, created_at: "2026-12-08T10:00:00Z" }],
    [msg("Deal Co-Pilot — GREEN", "2026-12-08T10:00:00Z"), msg("Offer: Acme", "2026-12-08T10:00:01Z"), msg("Re: Offer", "2026-12-09T10:00:00Z")],
    ME,
  );
  assert.equal(out.n1, "Re: Offer");
});

test("a read notification shows the message that raised it, else the first after", () => {
  const messages = [msg("First offer", "2026-12-03T10:00:00Z"), msg("Second offer", "2026-12-04T10:00:00Z")];
  const out = headlinesForNotifications(
    [
      { id: "old", chat_id: CHAT, read_at: "2026-12-03T11:00:00Z", created_at: "2026-12-03T10:00:00Z" },
      { id: "later", chat_id: CHAT, read_at: "2026-12-04T11:00:00Z", created_at: "2026-12-04T10:30:00Z" },
      { id: "before", chat_id: CHAT, read_at: "2026-12-04T11:00:00Z", created_at: "2026-12-02T10:00:00Z" },
    ],
    messages,
    ME,
  );
  assert.equal(out.old, "First offer");
  assert.equal(out.later, "Second offer");
  assert.equal(out.before, "First offer");
});

test("the viewer's own messages are never used", () => {
  const out = headlinesForNotifications(
    [{ id: "n1", chat_id: CHAT, read_at: null, created_at: "2026-12-08T10:00:00Z" }],
    [msg("Their offer", "2026-12-08T09:00:00Z", OTHER), msg("My reply", "2026-12-08T10:00:00Z", ME)],
    ME,
  );
  assert.equal(out.n1, "Their offer");
});

test("notifications without a room, or a room without messages, get nothing", () => {
  const out = headlinesForNotifications(
    [
      { id: "collab", chat_id: null, read_at: null, created_at: "2026-12-08T10:00:00Z" },
      { id: "empty", chat_id: "44444444-4444-4444-8444-444444444444", read_at: null, created_at: "2026-12-08T10:00:00Z" },
    ],
    [msg("Hello", "2026-12-08T10:00:00Z")],
    ME,
  );
  assert.deepEqual(out, {});
});
