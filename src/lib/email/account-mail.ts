/**
 * Sign-in, verification and security mail: a login code from Meta, a password
 * reset, a "new sign-in" alert. It reaches the creator's alias because their
 * Gmail forwards everything, and it is never an offer. Worse, its subject often
 * IS the code ("Use 61140719 to get back into your account"), so it must not be
 * stored in a deal room, shown in a notification or listed in the held panel.
 *
 * Pure and free. Judged on the subject and the sender, and on the body only when
 * the sender is an account or security address of a platform, so that a scam
 * "offer" that asks the creator to log in somewhere still reaches them rated
 * red instead of vanishing.
 */

const SUBJECT_SECURITY =
  /\b(?:verification|security|login|log-in|sign-?in|confirmation|one-time|access|2fa|two-factor|backup|recovery) code\b|\bOTP\b|\breset (?:your )?password\b|\bpassword reset\b|\bconfirm your (?:email|account|identity)\b|\bverify your (?:email|account|identity)\b|\bnew (?:sign-?in|login|device)\b|\bunusual (?:activity|sign-?in|login)\b|\bget back into your account\b|رمز (?:التحقق|الأمان|الدخول|التأكيد|الاسترداد)|كود (?:التحقق|التفعيل|الدخول)|للعودة إلى حسابك|للعوده الي حسابك|تسجيل (?:الدخول|دخول) جديد|إعادة تعيين كلمة (?:المرور|السر)|نشاط غير (?:معتاد|عادي)|تأكيد (?:حسابك|بريدك|هويتك)|\bactivate (?:your|the) (?:\w+ )?account\b|\baccount activation\b|\bcomplete your (?:sign-?up|registration|account)\b|\bconfirm your registration\b|\bfinish (?:setting up|creating) your account\b|(?:تفعيل|فعّل|فعل|تنشيط|نشّط) (?:حسابك|الحساب)|(?:أكمل|اكمل|إكمال|اكمال|تأكيد) (?:التسجيل|تسجيلك|إنشاء حسابك)/i;

/**
 * Send-domains that only carry a platform's own automated mail: Facebook and
 * Instagram notifications, Meta account mail, TikTok service mail, Google
 * account mail. A sponsor never writes from these, so anything from them is a
 * notice, never an offer (a real person at a platform writes from its main domain).
 */
const PLATFORM_NOTICE_DOMAIN =
  /(?:^|\.)facebookmail\.com$|^(?:mail|priority|security|business)\.instagram\.com$|(?:^|\.)account\.meta\.com$|^(?:mail|business|notifications?)\.meta\.com$|^service\.tiktok\.com$|^accounts\.google\.com$|^(?:notify|verify)\.(?:x|twitter)\.com$/i;

/** Local parts of account robots: security@, account-security@, verify@ ... */
const SECURITY_LOCAL =
  /^(?:security|account[-_.]?security|accounts?|verify|verification|login|signin|auth|password|otp|2fa|no[-_.]?reply[-_.]?security)(?:[-_.+][a-z0-9._-]*)?$/i;

/** Send-domains that only platforms' account systems use: account.meta.com, accounts.google.com ... */
const SECURITY_DOMAIN = /^(?:account|accounts|security|login|auth|id)\./i;

/** A standalone 4-8 digit code. */
const CODE = /(?<![\d.,$])\d{4,8}(?![\d.,%])/;

function senderParts(from: string | null): { local: string; domain: string } | null {
  if (!from) return null;
  const at = from.lastIndexOf("@");
  if (at <= 0) return null;
  return { local: from.slice(0, at).toLowerCase(), domain: from.slice(at + 1).toLowerCase() };
}

export function isAccountSecurityMail(input: { from: string | null; subject: string; bodyText?: string }): boolean {
  const subject = input.subject ?? "";
  if (SUBJECT_SECURITY.test(subject)) return true;
  const p = senderParts(input.from);
  if (!p) return false;
  if (PLATFORM_NOTICE_DOMAIN.test(p.domain)) return true;
  const robot = SECURITY_LOCAL.test(p.local) || SECURITY_DOMAIN.test(p.domain);
  if (!robot) return false;
  const head = `${subject}\n${(input.bodyText ?? "").slice(0, 600)}`;
  return CODE.test(head) || SUBJECT_SECURITY.test(head);
}
