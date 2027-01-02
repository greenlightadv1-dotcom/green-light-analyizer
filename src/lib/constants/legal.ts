/**
 * Every fact the Terms and Privacy Policy assert about the operator lives
 * here, so a change after incorporation is one edit rather than a hunt through
 * two long documents.
 *
 * ─────────────────────────────────────────────────────────────────────────
 *  Rule for this file: nothing in it may be invented.
 * ─────────────────────────────────────────────────────────────────────────
 * These values are rendered inside a binding agreement and are cross-checked
 * by Google's OAuth verification and Meta's App Review against public company
 * records. A plausible-looking but fictitious registered name, address or
 * commercial-register number is not a placeholder — it is a false statement
 * about a counterparty's identity, it fails those reviews harder than a blank,
 * and it makes the agreement unenforceable.
 *
 * So a value that is not yet known is left as an empty string, and every page
 * that renders it omits that clause entirely rather than printing a bracket.
 * The documents read as finished at every stage; they simply say less until
 * there is more that is true to say.
 */

/**
 * The name the service trades under and contracts in. This is real: it is the
 * brand, the domain and the sending identity.
 *
 * If the business is later incorporated under a different registered name, set
 * `ENTITY_REGISTERED_NAME` below; the documents then name both, which is what
 * both GDPR Art. 13(1)(a) and Egypt's PDPL Art. 2 require of a controller.
 */
export const ENTITY_NAME = "Green Light Catalyst";

/**
 * The same name as written in the founding contract's Arabic title
 * (owner-supplied, 2026-12-11).
 */
export const ENTITY_NAME_AR = "جرين لايت كاتاليست لتكنولوجيا المعلومات";

/** The entity's legal form, from the founding contract. */
export const ENTITY_LEGAL_FORM = "an Egyptian limited liability company";

/**
 * How the entity came into being, printed only while ENTITY_REGISTRATION is
 * empty. The founding contract is dated 6 November 2026 (owner-supplied; the
 * tax card's activity start date is the same day). Kept as a fallback now that
 * the register number below is filled in.
 */
export const ENTITY_FORMATION = "a founding contract dated 6 November 2026";

/**
 * The registered legal name, if it differs from the trading name above.
 * Empty until the entity exists. Never guess it.
 */
export const ENTITY_REGISTERED_NAME = "";

/**
 * Registered office address. Empty until there is a real one on file.
 *
 * Required before submitting to Google OAuth verification or Meta App Review:
 * both check it against the business records behind the domain.
 */
export const ENTITY_ADDRESS =
  "Office A1, Building No. 4, El Obour Buildings, Salah Salem, next to the Republican Guard House, 7th Floor, Apartment 5, Heliopolis (Misr El Gedida), Cairo, Arab Republic of Egypt";

/**
 * Commercial register number and tax registration number, copied from the
 * owner's papers (received 2026-12-22): the commercial register extract issued
 * by the Internal Trade Development Authority (Cairo Investment Commercial
 * Registry Office, register No. 318297, entered 19 November 2026) and the
 * Egyptian Tax Authority's tax card (Heliopolis II tax office). National ID
 * numbers, the card serial and the managers' personal details are deliberately
 * left out.
 */
export const ENTITY_REGISTRATION =
  "registered at the Cairo Investment Commercial Registry Office under commercial register No. 318297, tax registration No. 101-446-373";

/** Governing law. Egypt is the operating jurisdiction and primary market. */
export const GOVERNING_LAW = "the laws of the Arab Republic of Egypt";

/**
 * The forum for any dispute that is not resolved informally. Since the legal
 * review of 2026-12-26 it names the Cairo Economic Court, which hears civil
 * disputes under the Consumer Protection and E-Signature laws (Law 120/2008
 * art. 6, as amended by Law 146/2019).
 */
export const GOVERNING_FORUM = "the courts of Cairo, Arab Republic of Egypt, including the Cairo Economic Court where it is competent";
export const GOVERNING_FORUM_AR = "محاكم القاهرة، جمهورية مصر العربية، بما فيها المحكمة الاقتصادية بالقاهرة متى كانت مختصة";
export const GOVERNING_LAW_AR = "قوانين جمهورية مصر العربية";

/**
 * Where data-protection requests go. A support channel alone does not satisfy
 * GDPR Art. 15–22 or PDPL Art. 2, and a reviewer expects an address on the
 * product's own domain rather than free webmail.
 */
export const PRIVACY_EMAIL = "privacy@greenlightadvs.com";

/** General enquiries that are not data-protection requests. */
export const SUPPORT_EMAIL = "support@greenlightadvs.com";

/** Security reports, kept separate so they are not lost in support volume. */
export const SECURITY_EMAIL = "security@greenlightadvs.com";

/**
 * The Terms' revision date. The Terms state that the 10% rate took effect on
 * the date that revision was published, so this must stay equal to
 * COMMISSION_EFFECTIVE_DATE (pricing-copy.test.ts) until the Terms themselves
 * change. Update on every substantive change to the Terms.
 */
export const LEGAL_LAST_UPDATED = "22 November 2026";

/**
 * The Terms' own revision date from 24 November 2026, when section 2 changed
 * to describe self-opened accounts that stay on hold until approval, and
 * 5 December 2026, when the Content Plan's AI use was added to section 10, and
 * 22 December 2026, when the operator's register and tax numbers were added, and
 * 23 December 2026, when section 7's free first month became the website
 * offer's (offer accounts only, starting on approval). The
 * commission sentence still names its own date (COMMISSION_EFFECTIVE_DATE /
 * LEGAL_LAST_UPDATED), which did not move. Update on every substantive change
 * to the Terms. 2 January 2027 (owner decision): section 6's platform fee
 * became 10% (5% company, 5% creator; it was 7%: 4% + 3%) and section 7 names
 * what is free (the offer analyzer, deal rooms, media kit, deals) and what the
 * subscription unlocks (the daily content tools). Move this date to the day
 * the change is actually published.
 */
export const TERMS_LAST_UPDATED = "2 January 2027";
/**
 * 26 December 2026 (legal review): the Arabic version was published, section
 * 6 describes the direct payment while the wallet is paused, section 7 the
 * cancellation and refund rights, sections 8, 11, 13, 15, 16 and 17 took the
 * review's wording, and sections 18 to 23 were added. The Arabic page shows
 * the same date in Arabic.
 */
export const TERMS_LAST_UPDATED_AR = "2 يناير 2027";

/**
 * The Privacy Policy's own revision date. It moved apart from the Terms on
 * 23 November 2026, when section 6a (Twitch, Kick and TikTok connections) was
 * added and the Terms did not change; on 24 November 2026 section 12 changed
 * to describe self-opened accounts. Update on every substantive change to
 * the Privacy Policy (5 December 2026: section 4a, the Content Plan;
 * 22 December 2026: register and tax numbers in section 1; 27 December 2026:
 * section 4b, the Claude connector, with lines in sections 5, 7 and 9;
 * 28 December 2026: section 4a, news from GDELT instead of Google News and
 * the daily "video from today's news", with the list in section 7; and
 * section 4b, your voice in videos, with lines in sections 7 and 9; and
 * section 4c, the G room, with lines in sections 5, 6a and 9; and section
 * 4a again, news pictures and the two-line summary; and "Creator profile",
 * the full public media kit; 1 January 2027: section 6, Instagram through
 * Unified Login and "Read my comments", the audience summary from comment
 * text).
 * PRIVACY_CONSENT_VERSION (terms-consent.ts) was left at 2026-12-26: the
 * connector is optional and off until a person adds it, so no one is asked
 * to accept again. Whether to ask is the owner's and the lawyer's call.
 */
export const PRIVACY_LAST_UPDATED = "1 January 2027";
/**
 * 26 December 2026 (legal review): the Arabic version, data requests answered
 * within 6 working days, verification, wallet and support data named in
 * section 2, the PDPL legal bases in section 3, the breach notice in
 * section 11 and the retention lines in section 9.
 */
export const PRIVACY_LAST_UPDATED_AR = "1 يناير 2027";

/** Notice given before a material change takes effect. */
export const CHANGE_NOTICE_DAYS = 30;

/**
 * Response deadline for a data-subject request, in working days. Was 30
 * calendar days; the legal review of 2026-12-26 set 6 working days, the
 * period of the PDPL's Executive Regulations.
 */
export const DSR_RESPONSE_WORKING_DAYS = 6;

/** Retention after account closure, stated identically in both documents. */
export const RETENTION = {
  dealsAndMessagesMonths: 24,
  violationLogsMonths: 24,
  /** Commercial books, per Egyptian Commercial Code Law 17/1999 Art. 26 and Law 206/2020. */
  financialRecordsYears: 5,
} as const;

/**
 * The operator's identity as a single sentence, assembled from whichever of
 * the values above are actually known. Used by both documents so they can
 * never disagree about who the counterparty is.
 */
export function operatorIdentity(): string {
  const registered =
    ENTITY_REGISTERED_NAME && ENTITY_REGISTERED_NAME !== ENTITY_NAME
      ? `${ENTITY_NAME}, trading name of ${ENTITY_REGISTERED_NAME}`
      : ENTITY_NAME;

  let identity = ENTITY_NAME_AR
    ? `${registered} (${ENTITY_NAME_AR})`
    : registered;

  if (ENTITY_LEGAL_FORM) identity += `, ${ENTITY_LEGAL_FORM}`;
  if (ENTITY_REGISTRATION) {
    identity += `, ${ENTITY_REGISTRATION}`;
  } else if (ENTITY_FORMATION) {
    identity += ` incorporated under ${ENTITY_FORMATION}`;
  }
  if (ENTITY_ADDRESS) identity += `, whose address is ${ENTITY_ADDRESS}`;

  return identity;
}

/**
 * The operator's identity in Arabic, for the Arabic Terms and Privacy Policy.
 * The name is the founding contract's Arabic title. The legal form, register
 * and address are translations of the English values above (2026-12-26);
 * check them against the Arabic commercial register extract.
 */
export const ENTITY_LEGAL_FORM_AR = "شركة ذات مسؤولية محدودة مصرية";
export const ENTITY_REGISTRATION_AR =
  "مقيدة بمكتب سجل تجاري استثمار القاهرة برقم سجل تجاري 318297، ورقم تسجيل ضريبي 101-446-373";
export const ENTITY_ADDRESS_AR =
  "مكتب A1، مبنى رقم 4، عمارات العبور، صلاح سالم، بجوار دار الحرس الجمهوري، الدور السابع، شقة 5، مصر الجديدة، القاهرة، جمهورية مصر العربية";

export function operatorIdentityAr(): string {
  let identity = `${ENTITY_NAME_AR} (${ENTITY_NAME})`;
  if (ENTITY_LEGAL_FORM_AR) identity += `، ${ENTITY_LEGAL_FORM_AR}`;
  if (ENTITY_REGISTRATION_AR) identity += `، ${ENTITY_REGISTRATION_AR}`;
  if (ENTITY_ADDRESS_AR) identity += `، وعنوانها ${ENTITY_ADDRESS_AR}`;
  return identity;
}

