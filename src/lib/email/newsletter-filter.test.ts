import { test } from "node:test";
import assert from "node:assert/strict";
import { isUnreplyableSender, prefilterEmail, unreplyableReason } from "./newsletter-filter.ts";
import { EXPRESSVPN_NO_HEADERS, EXPRESSVPN_STYLE, PERSONAL_AR, PERSONAL_EN, SUNO_STYLE, type MailFixture } from "./fixtures/newsletters.ts";

const run = (m: MailFixture, over: Partial<Parameters<typeof prefilterEmail>[0]> = {}) =>
  prefilterEmail({ from: (/<(.+)>/.exec(m.from)?.[1] ?? m.from).toLowerCase(), subject: m.subject, bodyText: m.text, headers: m.headers, ...over });

test("a Suno-style newsletter and an ExpressVPN-style promo are skipped", () => {
  for (const m of [SUNO_STYLE, EXPRESSVPN_STYLE]) {
    const r = run(m);
    assert.equal(r.skip, true, m.subject);
    assert.ok(r.reasons.length > 0);
  }
});

test("the ExpressVPN promo is still skipped with every header stripped (sender subdomain + promo body)", () => {
  const r = run(EXPRESSVPN_NO_HEADERS);
  assert.equal(r.skip, true);
  assert.ok(r.reasons.some((x) => /newsletter or marketing address/.test(x)));
});

test("real personal offers in English and Arabic are not skipped, footer and all", () => {
  for (const m of [PERSONAL_EN, PERSONAL_AR]) {
    const r = run(m);
    assert.equal(r.skip, false, `${m.subject}: ${r.reasons.join("; ")}`);
  }
});

test("each header rule fires on its own", () => {
  const base = { from: "a@brand.example", subject: "Hi", bodyText: "A normal short personal message." };
  assert.equal(prefilterEmail({ ...base, headers: { "list-unsubscribe": "<x>" } }).skip, true);
  assert.equal(prefilterEmail({ ...base, headers: { "list-id": "<x>" } }).skip, true);
  assert.equal(prefilterEmail({ ...base, headers: { precedence: "bulk" } }).skip, true);
  assert.equal(prefilterEmail({ ...base, headers: { precedence: "list" } }).skip, true);
  assert.equal(prefilterEmail({ ...base, headers: { precedence: "normal" } }).skip, false);
  assert.equal(prefilterEmail({ ...base, headers: {} }).skip, false);
});

test("Gmail category labels are honoured when a header carries them", () => {
  const base = { from: "a@brand.example", subject: "Hi", bodyText: "A normal short personal message." };
  for (const label of ["CATEGORY_PROMOTIONS", "CATEGORY_UPDATES", "CATEGORY_FORUMS", "CATEGORY_SOCIAL"]) {
    assert.equal(prefilterEmail({ ...base, headers: { "x-gmail-labels": `Inbox,${label},Unread` } }).skip, true, label);
  }
  assert.equal(prefilterEmail({ ...base, headers: { "x-gmail-labels": "Inbox,CATEGORY_PRIMARY" } }).skip, false);
});

test("sender local parts: no-reply and newsletter styles are skipped, people are not", () => {
  const body = "A normal short personal message about a collaboration.";
  for (const local of ["noreply", "no-reply", "donotreply", "do-not-reply", "newsletter", "news", "mailer", "updates", "marketing", "noreply-eu", "news.team"]) {
    assert.equal(prefilterEmail({ from: `${local}@brand.example`, subject: "x", bodyText: body }).skip, true, local);
  }
  for (const local of ["layla", "partnerships", "sara.ahmed", "hello", "deals", "newsome"]) {
    assert.equal(prefilterEmail({ from: `${local}@brand.example`, subject: "x", bodyText: body }).skip, false, local);
  }
});

test("send-subdomains news., mail., e., email. are skipped; a bare domain is not", () => {
  const body = "A normal short personal message.";
  for (const host of ["news.brand.example", "mail.brand.example", "e.brand.example", "email.brand.example"]) {
    assert.equal(prefilterEmail({ from: `hello@${host}`, subject: "x", bodyText: body }).skip, true, host);
  }
  for (const host of ["brand.example", "mail.com", "email.com", "news.com"]) {
    assert.equal(prefilterEmail({ from: `hello@${host}`, subject: "x", bodyText: body }).skip, false, host);
  }
});

test("a body that is mostly footer is skipped; one normal footer is not", () => {
  const footer = ["Unsubscribe", "Manage your preferences", "View this email in your browser", "Privacy Policy", "© 2026 Co. All rights reserved."];
  assert.equal(prefilterEmail({ from: "a@b.example", subject: "x", bodyText: ["Hello", ...footer].join("\n") }).skip, true);
  const personal = ["Hi Karim,", "We would like to sponsor one video.", "Our budget is $900.", "Can you share your rate?", "Thanks,", "Sam", "Partnerships", "brand.example", "Unsubscribe", "© 2026 Brand"].join("\n");
  assert.equal(prefilterEmail({ from: "sam@brand.example", subject: "x", bodyText: personal }).skip, false);
});

test("reasons use the wording held.ts keys on, so the creator is told why in their language", () => {
  assert.ok(run(SUNO_STYLE).reasons.join("\n").match(/mailing-list/i));
  const noReply = prefilterEmail({ from: "noreply@brand.example", subject: "x", bodyText: "hi there friend, a message" });
  assert.ok(noReply.reasons.join("\n").includes("cannot receive replies"));
});

test("unreplyableReason: no-reply, newsletter, or replyable", () => {
  assert.equal(unreplyableReason("noreply@x.example"), "noReply");
  assert.equal(unreplyableReason("Do-Not-Reply@x.example"), "noReply");
  assert.equal(unreplyableReason("hello@news.expressvpn.example"), "newsletter");
  assert.equal(unreplyableReason("newsletter@x.example"), "newsletter");
  assert.equal(unreplyableReason("layla@brightwave-agency.example"), null);
  assert.equal(unreplyableReason(null), null);
  assert.equal(unreplyableReason("not-an-address"), null);
  assert.equal(isUnreplyableSender("hello@news.expressvpn.example"), true);
  assert.equal(isUnreplyableSender("sara@najm-media.example"), false);
});
