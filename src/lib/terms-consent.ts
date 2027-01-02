/**
 * Consent to the Terms of Use and the Privacy Policy (owner request,
 * 2026-12-23): every new account ticks an unticked box before it is created,
 * and every existing account is asked once, on its next visit, before it can
 * use the product. Each acceptance is kept with the versions it accepted
 * (migration 0057, terms-consent-server.ts).
 *
 * Raise a version only for a change people must agree to again (a material
 * change, with the notice in lib/constants/legal.ts). Every account is then
 * asked once more. A typo fix to the page needs no new version.
 */
// 2027-01-02: the platform fee rose to 10% (5% + 5%) and section 7 changed
// what the subscription covers, a change every account accepts again.
export const TERMS_CONSENT_VERSION = "2027-01-02";
export const PRIVACY_CONSENT_VERSION = "2026-12-26";

/**
 * The two checkboxes' form fields (legal review, 2026-12-26: one box for the
 * Terms and a separate one for the Privacy Policy). A ticked checkbox posts
 * "on". Both are required; each acceptance row records the version of each
 * document, so the two consents are kept apart.
 */
export const CONSENT_FIELD = "accept_terms";
export const PRIVACY_CONSENT_FIELD = "accept_privacy";

export const CONSENT_METHODS = ["signup_email", "signup_google", "signup_apple", "activation", "prompt"] as const;
export type ConsentMethod = (typeof CONSENT_METHODS)[number];

/** True only for a ticked box. */
export function consentTicked(value: unknown): boolean {
  return value === "on";
}

/** True only when both boxes, the Terms and the Privacy Policy, are ticked. */
export function bothConsentsTicked(form: { get(name: string): unknown }): boolean {
  return consentTicked(form.get(CONSENT_FIELD)) && consentTicked(form.get(PRIVACY_CONSENT_FIELD));
}

export type ConsentColumns = {
  terms_accepted_version?: string | null;
  privacy_accepted_version?: string | null;
};

/**
 * Whether this account still has to accept the current versions. A database
 * without 0057 returns no such columns: nobody is asked until it is applied,
 * so deploying the code first never locks anyone out.
 */
export function needsConsent(profile: ConsentColumns): boolean {
  if (!("terms_accepted_version" in profile)) return false;
  return profile.terms_accepted_version !== TERMS_CONSENT_VERSION || profile.privacy_accepted_version !== PRIVACY_CONSENT_VERSION;
}

/** The one-time "accept to continue" page for existing accounts. */
export const ACCEPT_TERMS_PATH = "/accept-terms";
