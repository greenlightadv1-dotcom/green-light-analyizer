/**
 * The identity images and the consent the applicant gives before the camera
 * opens (owner's decision, 2026-12-26; migration 0061). Pure, so the upload
 * route and the tests share it.
 */
export const IDENTITY_DOC_TYPES = ["selfie", "id_front", "id_back"] as const;

export function isIdentityDocType(docType: string): boolean {
  return (IDENTITY_DOC_TYPES as readonly string[]).includes(docType);
}

/** The form field the camera sends with each identity image. */
export const IDENTITY_CONSENT_FIELD = "identity_consent";

/** True only when the applicant ticked the consent box ("yes"). */
export function identityConsentGiven(raw: unknown): boolean {
  return raw === "yes";
}
