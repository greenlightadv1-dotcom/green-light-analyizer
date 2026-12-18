import { test } from "node:test";
import assert from "node:assert/strict";
import { isAccountSecurityMail } from "./account-mail.ts";

test("sign-in codes, password resets and security alerts are recognised in Arabic and English", () => {
  for (const mail of [
    { from: "security@account.meta.com", subject: "استخدم 12345678 للعودة إلى حسابك" },
    { from: "security@account.meta.com", subject: "Your code", bodyText: "Your login code is 482913." },
    { from: "no-reply@accounts.google.com", subject: "Security alert", bodyText: "A new sign-in on Windows" },
    { from: "support@service.example", subject: "Your verification code: 4471" },
    { from: "hello@app.example", subject: "Reset your password" },
    { from: "info@site.example", subject: "رمز التحقق الخاص بك" },
  ]) assert.equal(isAccountSecurityMail(mail), true, `${mail.from} / ${mail.subject}`);
});

test("offers are not mistaken for account mail, even ones that mention logging in or a figure", () => {
  for (const mail of [
    { from: "deals@brand.example", subject: "Sponsorship for your channel", bodyText: "Budget 1500 USD. Log in to our portal to see the brief." },
    { from: "kenny@pay.example", subject: "هل يناسب هذا جمهورك؟", bodyText: "عمولة على كل بطاقة 2026" },
    { from: "partners@game.example", subject: "Paid integration, 30000 installs goal" },
    { from: "accounts@agency.example", subject: "Collaboration proposal" },
  ]) assert.equal(isAccountSecurityMail(mail), false, `${mail.from} / ${mail.subject}`);
});

test("account activation and platform notices (Facebook, Instagram, Meta, TikTok) are never offers", () => {
  for (const mail of [
    { from: "hello@app.example", subject: "Activate your Instagram account" },
    { from: "info@site.example", subject: "فعّل حسابك الآن" },
    { from: "team@brand.example", subject: "Complete your registration" },
    { from: "friendsuggestion@facebookmail.com", subject: "جديد في شبكتك" },
    { from: "notification@service.tiktok.com", subject: "BEPO FF أعاد نشر فيديو" },
    { from: "news@account.meta.com", subject: "Your account" },
  ]) assert.equal(isAccountSecurityMail(mail), true, `${mail.from} / ${mail.subject}`);
  // A partnership from a platform's main domain is not a notice.
  assert.equal(isAccountSecurityMail({ from: "partners@tiktok.com", subject: "Creator campaign brief" }), false);
});
