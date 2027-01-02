import type { VerificationKind } from "../types/database.ts";

/**
 * The decision email after an admin approves, rejects or asks for more
 * information. Pure: the caller sends it with the existing Resend helper and
 * tests never send anything.
 *
 * No price is stated, because none is set (CLAUDE.md §8: unified Creator
 * Plan, no subscription price, 10% commission on completed deals, settled
 * manually). The payment wording is pending owner review
 * (PENDING_OWNER_DECISIONS item 13).
 */
export type DecisionEmail = { title: string; message: string; ctaLabel: string; ctaUrl: string; tone: "success" | "warning" | "info" };

const WHO: Record<VerificationKind, string> = {
  creator_kyc: "creator account",
  company_kyb: "company account",
  representative: "company representative account",
};

export function decisionEmail(
  kind: VerificationKind,
  decision: "approved" | "rejected" | "needs_info",
  siteUrl: string,
  note?: string | null,
  /** End of the free month, when this approval started one (offer accounts only). */
  freeMonthUntil?: string | null,
): DecisionEmail {
  const base = siteUrl.replace(/\/+$/, "");
  if (decision === "approved") {
    const freeMonth = freeMonthUntil
      ? `Your free month from our website offer has started and runs until ${new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Africa/Cairo" }).format(new Date(freeMonthUntil))}. `
      : "";
    const next =
      kind === "creator_kyc"
        ? `Next: connect your channels in the Media Kit and open Opportunities. ${freeMonth}On each deal the company pays Green Light a 10% platform fee before work starts: 5% is the company's fee and 5% is your fee, which the company deducts from what it pays you. The company pays you directly; Green Light never holds the money for a deal, and nothing is charged automatically.`
        : "Next: complete your company details and open Discover. Company access is free. On each deal you pay Green Light a 10% platform fee before work starts (5% is your fee and 5% the creator's, which you deduct from the creator's payment), then pay the creator directly. Green Light never holds the money for a deal, and nothing is charged automatically.";
    return {
      title: "Your Green Light account is approved",
      message: `We reviewed your ${WHO[kind]} documents and approved the account. ${next}`,
      ctaLabel: "Sign in",
      ctaUrl: `${base}/login`,
      tone: "success",
    };
  }
  if (decision === "needs_info") {
    return {
      title: "We need a little more information",
      message: `Our team reviewed your ${WHO[kind]} verification and needs more information before deciding${note ? `: ${note}` : "."}`,
      ctaLabel: "Open verification",
      ctaUrl: `${base}/verification`,
      tone: "info",
    };
  }
  return {
    title: "Your Green Light verification was not approved",
    message: `We reviewed your ${WHO[kind]} verification and could not approve it${note ? `. Reason: ${note}` : "."} You can contact support if you think this is a mistake.`,
    ctaLabel: "Contact support",
    ctaUrl: `${base}/verification`,
    tone: "warning",
  };
}

/**
 * Email with the link that continues an application. Sent when an
 * application starts, when the applicant asks for a new link, and with a
 * request for more information. The link itself is the only secret; no
 * application details are repeated in the email.
 */
export function resumeEmail(link: string, ttlDays: number, infoRequest?: string | null): DecisionEmail {
  const asked = infoRequest ? `Our team reviewed your application and needs more information: ${infoRequest} ` : "";
  return {
    title: infoRequest ? "We need a little more information" : "Continue your Green Light application",
    message: `${asked}Use this link to continue your application. It works for ${ttlDays} days. If you did not apply, you can ignore this email.`,
    ctaLabel: "Continue application",
    ctaUrl: link,
    tone: "info",
  };
}

/**
 * Approval email for an application: a one-time link to create the account.
 * No password is ever emailed; the applicant chooses one on the page.
 */
export function activationEmail(kind: VerificationKind, link: string, ttlHours: number): DecisionEmail {
  const next =
    kind === "creator_kyc"
      ? "On each deal the company pays Green Light a 10% platform fee before work starts: 5% is the company's fee and 5% is your fee, which the company deducts from what it pays you. The company pays you directly; Green Light never holds the money for a deal, and nothing is charged automatically."
      : "Company access is free. On each deal you pay Green Light a 10% platform fee before work starts (5% is your fee and 5% the creator's, which you deduct from the creator's payment), then pay the creator directly. Green Light never holds the money for a deal, and nothing is charged automatically.";
  return {
    title: "Your Green Light application is approved",
    message: `We reviewed your ${WHO[kind]} application and approved it. Create your account with the button below: you will choose your own password. The link works once, for ${ttlHours} hours. ${next}`,
    ctaLabel: "Create your account",
    ctaUrl: link,
    tone: "success",
  };
}
