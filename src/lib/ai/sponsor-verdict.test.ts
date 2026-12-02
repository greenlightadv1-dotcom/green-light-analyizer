import { test } from "node:test";
import assert from "node:assert/strict";
import { judgeSponsor } from "./sponsor-verdict.ts";

const creatorHandles = ["bepoff196", "bepoff196@gmail.com"];
const codes = (r: ReturnType<typeof judgeSponsor>) => r.reasons.map((x) => x.code);

// Shapes below are condensed from a real creator inbox (reviewed 2026-12).

test("brand mail from its own domain with concrete terms is trusted (Temu, paid in reality)", () => {
  const r = judgeSponsor({
    from: "esme.wang.mkt@emea.temu.com",
    subject: "Re: Temu Paid Collaboration - Follow UP",
    bodyText:
      "Payment is typically received within 15 to 25 working days.\n\nesme.wang\nMarketing Manager | Temu Marketing Team\nEmail: x Web: www.temu.com",
    domainAgeDays: 4000,
  });
  assert.equal(r.verdict, "trusted");
});

test("a domain that paid you before is trusted even without a signature", () => {
  const r = judgeSponsor({ from: "deals@acme-media.com", subject: "Another one", bodyText: "Hi again", priorPaidDeals: 1 });
  assert.equal(r.verdict, "trusted");
});

test("look-alike domain: hyperx-mail.com", () => {
  const r = judgeSponsor({
    from: "cyril@hyperx-mail.com",
    subject: "HyperX - Collaboration proposal #9230",
    bodyText: "We're with the HyperX team and we love your videos.",
  });
  assert.equal(r.verdict, "avoid");
  assert.ok(codes(r).includes("lookalike_domain"));
  assert.ok(codes(r).includes("numbered_template"));
});

test("look-alike domain + password-protected archive (OPPO)", () => {
  const r = judgeSponsor({
    from: "collab@oppo-team.info",
    subject: "Re: Exciting Proposal Tailored to Your Content",
    bodyText:
      "Compensation: $5,000 (50% upon signing)\nhttps://mega.nz/file/abc 🔒 Password\nTo open the contract, please use an archive tool like WinRAR.",
  });
  assert.equal(r.verdict, "avoid");
  assert.ok(codes(r).includes("protected_download"));
});

test("famous brand from a foreign free mailbox: Red Bull via telia.com", () => {
  const r = judgeSponsor({
    from: "tuppvagen@telia.com",
    subject: "Red Bull and your creative style bepoff196",
    bodyText: "Hi bepoff196,\n\nWe came across your channel on 2026-01-25 at around 19:15.",
    creatorHandles,
  });
  assert.equal(r.verdict, "avoid");
  assert.ok(codes(r).includes("brand_from_foreign_free_mail"));
  assert.ok(codes(r).includes("username_greeting"));
  assert.ok(codes(r).includes("timestamp_template"));
});

test("Sennheiser from wp.pl asking to verify the YouTube channel on a third-party site", () => {
  const r = judgeSponsor({
    from: "adrian.yarlow110@wp.pl",
    subject: "Sennheiser's Team Sends a Partnership Invitation",
    bodyText:
      "Compensation: $500 to $8,000. Please register on YouDigital to proceed. Click Get Started, verify your YouTube, and fill out the form.",
  });
  assert.equal(r.verdict, "avoid");
  assert.ok(codes(r).includes("account_access_request"));
});

test("thread hijack: the domain changed after the first message", () => {
  const r = judgeSponsor({
    from: "cyril@somecorp.example",
    subject: "Following up",
    bodyText: "Let's continue.",
    earlierSenderDomains: ["libero.it"],
  });
  assert.equal(r.verdict, "avoid");
  assert.ok(codes(r).includes("sender_domain_changed"));
});

test("a fraud-list hit on the domain is avoid", () => {
  const r = judgeSponsor({ from: "a@b.example", subject: "Collab", bodyText: "hello", flaggedByLookup: true });
  assert.equal(r.verdict, "avoid");
});

test("agency mass outreach is needs_verification, never trusted or avoid", () => {
  const r = judgeSponsor({
    from: "tessa.carter@growmaxvalue.com",
    subject: "bepo_ff x TeraBox | Paid Collaboration Inquiry",
    bodyText:
      "Budget: Flat rate. If you're interested, just reply your budget here.\nTo stop receiving emails from us, please click here to unsubscribe https://www.easykol.com/x",
    domainAgeDays: 900,
  });
  assert.equal(r.verdict, "needs_verification");
  assert.ok(codes(r).includes("mass_outreach"));
});

test("a one-line Arabic ad request from a Gmail account is needs_verification", () => {
  const r = judgeSponsor({
    from: "kknm40274@gmail.com",
    subject: "اعلان",
    bodyText: "سلام عليكم انا عايز اعمل اعلان ل ستور بتاعي ممكن اعرف السعر",
  });
  assert.equal(r.verdict, "needs_verification");
});

test("brand claim from personal Gmail asks for proof instead of condemning", () => {
  const r = judgeSponsor({
    from: "jane.doe@gmail.com",
    subject: "Attack team / Razer partnership",
    bodyText: "Hello, I am a rep for Razer in MENA and want to sponsor you.",
  });
  assert.equal(r.verdict, "needs_verification");
  assert.ok(codes(r).includes("brand_from_personal_mail"));
});

test("clean-looking unknown corporate domain without proof is not trusted", () => {
  const r = judgeSponsor({
    from: "sales@unknown-widgets.example",
    subject: "Sponsorship",
    bodyText: "We would like to sponsor you for $500.",
  });
  assert.equal(r.verdict, "needs_verification");
});

test("a brand-new domain asks for verification", () => {
  const r = judgeSponsor({ from: "x@fresh.example", subject: "Collab", bodyText: "Hi", domainAgeDays: 12 });
  assert.equal(r.verdict, "needs_verification");
  assert.ok(codes(r).includes("new_domain"));
});
