import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  checkInviteMessage,
  cleanInviterName,
  containsLink,
  defaultInviteMessage,
  inviteFromName,
  INVITE_KINDS,
  INVITE_LANGUAGES,
  inviteSubject,
  joinUrl,
  normalizeInviteEmail,
  normalizeWhatsAppPhone,
  stopUrl,
  whatsappText,
  whatsappUrl,
} from "./rules.ts";
import { inviteAddressHash, readStopToken, stopToken } from "./tokens.ts";

test("email addresses are trimmed, lowercased and checked", () => {
  assert.equal(normalizeInviteEmail("  Sara@Brand.COM "), "sara@brand.com");
  for (const bad of ["", "sara", "sara@brand", "a b@c.com", "x@y.c", "<x@y.com>", "a@b.com, c@d.com", 5, null]) {
    assert.equal(normalizeInviteEmail(bad), null, String(bad));
  }
});

test("WhatsApp numbers become wa.me digits", () => {
  assert.equal(normalizeWhatsAppPhone("+20 100 123 4567"), "201001234567");
  assert.equal(normalizeWhatsAppPhone("01001234567"), "201001234567");
  assert.equal(normalizeWhatsAppPhone("00966 50 123 4567"), "966501234567");
  assert.equal(normalizeWhatsAppPhone("+1 (415) 555-0100"), "14155550100");
  assert.equal(normalizeWhatsAppPhone(""), "");
  assert.equal(normalizeWhatsAppPhone("   "), "");
  for (const bad of ["abc", "+0123456789", "123", "+20 100 abc", "1".repeat(20)]) {
    assert.equal(normalizeWhatsAppPhone(bad), null, bad);
  }
});

test("links, web addresses and emails are spotted in any language", () => {
  for (const s of [
    "see https://x.io",
    "go to www.example",
    "write me at me@mail.com",
    "visit bit.ly/abc",
    "شوف evil.com يا باشا",
    "evil.com",
    "(brand.co)",
    "اضغط هنا brand.net، شكراً",
  ]) {
    assert.ok(containsLink(s), s);
  }
  for (const s of ["Green Light is great", "سعر 3.5 دولار", "e.g. this", "U.S. brands", "Hi, I'm Sara."]) {
    assert.ok(!containsLink(s), s);
  }
});

test("every ready message passes the message check, names the inviter, and has no link", () => {
  for (const kind of INVITE_KINDS) {
    for (const lang of INVITE_LANGUAGES) {
      const withName = defaultInviteMessage(kind, lang, "Bepo FF");
      assert.ok(withName.includes("Bepo FF"));
      assert.deepEqual(checkInviteMessage(withName), { ok: true, message: withName });
      const noName = defaultInviteMessage(kind, lang, "");
      assert.equal(checkInviteMessage(noName).ok, true);
      assert.ok(inviteSubject(kind, lang, "Bepo FF").includes("Bepo FF"));
      assert.ok(inviteSubject(kind, lang, "").includes("Green Light"));
    }
  }
});

test("a name that carries a link is dropped from the message and subject", () => {
  assert.equal(cleanInviterName("Win at evil.com"), "");
  assert.equal(cleanInviterName("  Sara   Ali "), "Sara Ali");
  assert.equal(cleanInviterName("x".repeat(200)).length, 80);
  assert.ok(!defaultInviteMessage("creator", "en", "evil.com").includes("evil.com"));
});

test("the message check trims, caps and refuses links", () => {
  assert.deepEqual(checkInviteMessage("short"), { ok: false, reason: "too_short" });
  assert.deepEqual(checkInviteMessage("a".repeat(1001)), { ok: false, reason: "too_long" });
  assert.deepEqual(checkInviteMessage("Join us here: https://phish.example now"), { ok: false, reason: "has_link" });
  assert.deepEqual(checkInviteMessage("  Hello there,\r\n\r\n\r\n\r\nwelcome  "), { ok: true, message: "Hello there,\n\nwelcome" });
  assert.equal(checkInviteMessage(undefined).ok, false);
});

test("join and WhatsApp links", () => {
  assert.equal(joinUrl("https://greenlightadvs.com/", "company"), "https://greenlightadvs.com/get-started/company");
  const text = whatsappText("Hi there ", "https://greenlightadvs.com/get-started/creator");
  assert.equal(text, "Hi there\n\nhttps://greenlightadvs.com/get-started/creator");
  assert.equal(whatsappUrl("201001234567", "أهلاً & hi"), "https://wa.me/201001234567?text=%D8%A3%D9%87%D9%84%D8%A7%D9%8B%20%26%20hi");
  assert.ok(whatsappUrl("", "x").startsWith("https://wa.me/?text="));
});

test("address hashes are keyed and stop tokens can't be forged", () => {
  const h = inviteAddressHash("sara@brand.com", "k1");
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.notEqual(h, inviteAddressHash("sara@brand.com", "k2"));
  assert.notEqual(h, inviteAddressHash("sara2@brand.com", "k1"));
  const t = stopToken(h, "k1");
  assert.equal(readStopToken(t, "k1"), h);
  assert.equal(readStopToken(t, "k2"), null);
  assert.equal(readStopToken(`${"0".repeat(64)}.${t.split(".")[1]}`, "k1"), null);
  assert.equal(readStopToken("nonsense", "k1"), null);
  assert.equal(readStopToken(undefined, "k1"), null);
  assert.equal(stopUrl("https://greenlightadvs.com", t), `https://greenlightadvs.com/invite/stop?t=${t}`);
});

test("the From name reads as a person via Green Light and can't break the header", () => {
  assert.equal(inviteFromName("Ayman Mansour"), "Ayman Mansour via Green Light");
  assert.equal(inviteFromName('Sara "Boss" <Ali>, x'), "Sara Boss Ali x via Green Light");
  assert.equal(inviteFromName('Evil" <x@y.com>'), "Green Light");
  assert.equal(inviteFromName("أيمن منصور"), "أيمن منصور via Green Light");
  assert.equal(inviteFromName(""), "Green Light");
  assert.equal(inviteFromName("win at evil.com"), "Green Light");
});
