import { strict as assert } from "node:assert";
import { test } from "node:test";

import {
  confirmationCodeFromSubject,
  confirmationLinkPathFromText,
  confirmationRequesterFromText,
  decodeConfirmationDetail,
  encodeConfirmationDetail,
  isConfirmationDetail,
  isGmailForwardingConfirmation,
} from "./gmail-confirmation.ts";

/** D4: Gmail's forwarding confirmation is setup mail, never a sponsorship offer. */

const SUBJECT = "(#123456789) Gmail Forwarding Confirmation - Receive Mail from creator@mail.example";
const FROM = "forwarding-noreply@google.com";

test("recognises the genuine confirmation", () => {
  assert.ok(isGmailForwardingConfirmation({ from: FROM, subject: SUBJECT }));
  assert.ok(isGmailForwardingConfirmation({ from: " Forwarding-NoReply@Google.com ", subject: SUBJECT }));
  // Localised subjects keep the (#code) prefix.
  assert.ok(isGmailForwardingConfirmation({ from: FROM, subject: "(#987654321) تأكيد إعادة توجيه Gmail" }));
  assert.ok(
    isGmailForwardingConfirmation({
      from: FROM,
      subject: SUBJECT,
      headers: { "authentication-results": "mx.example; dkim=pass header.d=google.com; dmarc=pass" },
      authentication: { spf: "pass", dkim: "pass", dmarc: "pass" },
    }),
  );
});

test("any other sender is not a confirmation, whatever the subject", () => {
  for (const from of [
    "noreply@google.com",
    "forwarding-noreply@google.com.evil.example",
    "forwarding-noreply@googIe.com",
    "deals@brand.example",
    null,
  ]) {
    assert.equal(isGmailForwardingConfirmation({ from, subject: SUBJECT }), false, String(from));
  }
});

test("the subject must start with the (#code) prefix", () => {
  for (const subject of [
    "Gmail Forwarding Confirmation",
    "Re: (#123456789) Gmail Forwarding Confirmation",
    "(#12345) too short",
    "(#1234567890123) too long",
    "(#abc123456) not digits",
    "",
    null,
    undefined,
  ]) {
    assert.equal(isGmailForwardingConfirmation({ from: FROM, subject }), false, String(subject));
  }
});

test("a DKIM or DMARC failure means it is not from Google", () => {
  for (const headers of [
    { "authentication-results": "mx.example; dkim=fail; dmarc=pass" },
    { "authentication-results": "mx.example; dkim=pass; dmarc=fail" },
    { "authentication-results": "mx.example; dmarc=permerror" },
  ]) {
    assert.equal(isGmailForwardingConfirmation({ from: FROM, subject: SUBJECT, headers }), false);
  }
  for (const authentication of [{ dkim: "fail" }, { dmarc: "FAIL" }, { dkim: "softfail" }]) {
    assert.equal(isGmailForwardingConfirmation({ from: FROM, subject: SUBJECT, authentication }), false);
  }
  // SPF alone is not decisive.
  assert.ok(isGmailForwardingConfirmation({ from: FROM, subject: SUBJECT, authentication: { spf: "fail" } }));
});

test("only the digits are extracted — never a link or other text", () => {
  assert.equal(confirmationCodeFromSubject(SUBJECT), "123456789");
  assert.equal(confirmationCodeFromSubject("  (#555666777) x https://evil.example"), "555666777");
  assert.equal(confirmationCodeFromSubject("https://evil.example (#555666777)"), null);
  assert.equal(confirmationCodeFromSubject(null), null);
});

// --- the link-only format (no `(#code)` in the subject) -----------------------

const PATH = "/mail/vf-%5BANGjdJ8Qw-nWhIndnwtTk4QIH0SW-L6qAPb8GMV19U7BCDsPwqnG666x5%5D-ujhk7zXgdEBW7SeUshwWzZ2wDKc";
const LINK_BODY = `rezka@gmail.com has requested to automatically forward mail to your email\naddress a@analyze.example.\n\nplease click the link below to confirm the request:\n\nhttps://mail-settings.google.com${PATH}\n\nThanks for using Gmail!`;
const LINK_SUBJECT = "(Gmail Forwarding Confirmation - Receive Mail from rezka@gmail.com";

test("the code-less format is recognised by its Google link, not its subject", () => {
  assert.ok(isGmailForwardingConfirmation({ from: FROM, subject: LINK_SUBJECT, text: LINK_BODY }));
  assert.equal(isGmailForwardingConfirmation({ from: FROM, subject: LINK_SUBJECT, text: "no link here" }), false);
  assert.equal(isGmailForwardingConfirmation({ from: "deals@brand.example", subject: LINK_SUBJECT, text: LINK_BODY }), false);
  assert.equal(
    isGmailForwardingConfirmation({ from: FROM, subject: LINK_SUBJECT, text: LINK_BODY, authentication: { dkim: "fail" } }),
    false,
    "a DKIM failure is still not trusted",
  );
});

test("only a mail-settings.google.com /mail/vf- path is ever extracted", () => {
  assert.equal(confirmationLinkPathFromText(LINK_BODY), PATH);
  assert.equal(confirmationLinkPathFromText("https://evil.example/mail/vf-%5BANGjdJ8Qw-nWhIndnwtTk4QIH0SW%5D"), null);
  assert.equal(confirmationLinkPathFromText("https://mail-settings.google.com.evil.example/mail/vf-%5BANGjdJ8Qw-nWhIndnwtTk4QIH0SW%5D"), null);
  assert.equal(confirmationLinkPathFromText("http://mail-settings.google.com/mail/vf-%5BANGjdJ8Qw-nWhIndnwtTk4QIH0SW%5D"), null);
  assert.equal(confirmationRequesterFromText(LINK_BODY), "rezka@gmail.com");
});

test("the stored detail round-trips to a fixed-host link and refuses anything else", () => {
  const detail = encodeConfirmationDetail(PATH, "rezka@gmail.com");
  assert.ok(isConfirmationDetail(detail));
  assert.deepEqual(decodeConfirmationDetail(detail), {
    link: `https://mail.google.com${PATH}`,
    requester: "rezka@gmail.com",
  });
  assert.equal(encodeConfirmationDetail("/anything", null), "gmail forwarding confirmation");
  assert.equal(isConfirmationDetail("gmail forwarding confirmation"), true);
  // A tampered row cannot point the creator anywhere else.
  assert.equal(decodeConfirmationDetail("gmail forwarding confirmation|//evil.example/x|").link, null);
  assert.equal(decodeConfirmationDetail("gmail forwarding confirmation|/mail/vf-short|").link, null);
  assert.equal(decodeConfirmationDetail("something else|" + PATH + "|").link, null);
});

test("the real mail.google.com confirmation link (Dec 2026) is recognised, the cancel link is not taken", () => {
  const body = "x@gmail.com has requested to automatically forward mail to your email\naddress a@analyze.example.\n\nhttps://mail.google.com/mail/vf-%5BANGjdJ_Dh6txE4suQWKBx7s8--BqPGvewTFIqfxAuB6fzd2qDEOV6HZS8isE98FvvIkUwnEs6CYTm%5D-VnT0DSzLgkpXNXflLhKOTXxcdWg\n\ncancel:\nhttps://mail.google.com/mail/uf-%5BANGjdJ_d%5D-VnT0\n";
  const path = confirmationLinkPathFromText(body);
  assert.match(path ?? "", /^\/mail\/vf-/);
  assert.equal(isGmailForwardingConfirmation({ from: "forwarding-noreply@google.com", subject: "(Gmail Forwarding Confirmation - Receive Mail from x@gmail.com", text: body }), true);
});
