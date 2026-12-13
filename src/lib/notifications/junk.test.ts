import { test } from "node:test";
import assert from "node:assert/strict";
import { isJunkMessageNotification } from "./junk.ts";

const n = (sender: string | null, headline: string | null, kind = "message_received") => ({ kind, sender, headline });

test("newsletters, no-reply robots and sign-in code mail are left off the list", () => {
  assert.equal(isJunkMessageNotification(n("hello@news.vpn.example", "Last days: up to 87% off")), true);
  assert.equal(isJunkMessageNotification(n("noreply@chat.example", "Updates to our legal documents")), true);
  assert.equal(isJunkMessageNotification(n("security@account.meta.example", "استخدم 12345678 للعودة إلى حسابك")), true);
  assert.equal(isJunkMessageNotification(n("someone@mail.example", "Your verification code is 4471")), true);
});

test("a sponsor's message and every other kind of notification stay", () => {
  assert.equal(isJunkMessageNotification(n("deals@brand.example", "Sponsorship for your next video")), false);
  assert.equal(isJunkMessageNotification(n(null, "Re: the brief")), false);
  assert.equal(isJunkMessageNotification(n("noreply@x.example", "x", "brief_invite")), false);
});
