import type { SafeBrowsingResult, WhoisResult } from "./types";

/**
 * Pure trust-score rubric for the domain behind a sponsorship offer.
 *
 *   Safe Browsing flagged any checked URL          -70
 *   Domain age < 6 months                          -25
 *   Domain age 6-12 months                          -10
 *   Expires within 30 days                          -20
 *   Expires within 90 days                          -10
 *   Registrant org AND name hidden, domain < 2 years   -10
 *   Registrant hidden, domain 2+ years (or age unknown)  0, a neutral note
 *
 * Floored at 0, capped at 100.
 *
 * Honesty rule (mirrors this app's core anti-fraud principle — never present
 * data as checked when it wasn't): if neither check succeeded, this returns
 * score: null. A caller must render that as "unavailable", never as a
 * numeric default like 0 or 100 — either would misrepresent what was
 * actually verified.
 */
export function computeTrustScore(
  safeBrowsing: SafeBrowsingResult | null,
  whois: WhoisResult | null,
  now: number = Date.now(),
): { score: number | null; reasons: string[]; notes: string[] } {
  if (!safeBrowsing && !whois) return { score: null, reasons: [], notes: [] };

  const DAY_MS = 24 * 60 * 60 * 1000;
  const reasons: string[] = [];
  const notes: string[] = [];
  let score = 100;
  let ageDays: number | null = null;

  if (safeBrowsing?.flagged) {
    score -= 70;
    reasons.push(
      `Flagged by Google Safe Browsing: ${safeBrowsing.threatTypes.join(", ")}`,
    );
  }

  if (whois?.createdAt) {
    const age = (now - new Date(whois.createdAt).getTime()) / DAY_MS;
    ageDays = Number.isFinite(age) ? age : null;
    if (ageDays === null) {
      // unreadable date: no age-based deduction
    } else if (ageDays < 182) {
      score -= 25;
      reasons.push("Domain was registered less than 6 months ago");
    } else if (ageDays < 365) {
      score -= 10;
      reasons.push("Domain was registered less than 12 months ago");
    }
  }

  if (whois?.expiresAt) {
    const daysLeft = (new Date(whois.expiresAt).getTime() - now) / DAY_MS;
    if (daysLeft < 30) {
      score -= 20;
      reasons.push("Domain registration expires within 30 days");
    } else if (daysLeft < 90) {
      score -= 10;
      reasons.push("Domain registration expires within 90 days");
    }
  }

  // A hidden registrant is a warning only on a NEW domain. Privacy-protected
  // registration is the default at most registrars (and GDPR-driven), so on a
  // domain that has existed for years it says nothing about the sender: it is
  // shown as a neutral note and costs no points. With no readable age we cannot
  // call the domain new, so that is a note too.
  if (whois && isRedacted(whois.registrantOrganization) && isRedacted(whois.registrantName)) {
    if (ageDays !== null && ageDays < ESTABLISHED_DAYS) {
      score -= 10;
      reasons.push("Registrant identity is hidden on a domain registered less than 2 years ago");
    } else {
      notes.push(
        ageDays !== null
          ? `Registrant details are privacy-protected, which is normal for a domain registered ${Math.floor(ageDays / 365)} years ago`
          : "Registrant details are privacy-protected (domain age unknown)",
      );
    }
  }

  return { score: Math.max(0, Math.min(100, score)), reasons, notes };
}

/** A domain this old has had time to be a real business; registrant privacy is then just the registrar's default. */
const ESTABLISHED_DAYS = 730;

const PRIVACY_PATTERNS = [
  "privacy",
  "redacted",
  "proxy",
  "whoisguard",
  "domains by proxy",
  "protect",
];

function isRedacted(value: string | null): boolean {
  if (!value || !value.trim()) return true;
  const lower = value.toLowerCase();
  return PRIVACY_PATTERNS.some((p) => lower.includes(p));
}
