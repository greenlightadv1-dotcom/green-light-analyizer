/**
 * Domain/security check for the Manual Analyzer.
 *
 * Not part of the original CLAUDE.md §5 spec — an extension added on top of
 * it. Every result field that comes from a third-party API is nullable, and
 * null always means "could not check", never "checked and clean". A missing
 * key or a failed call must never be indistinguishable from a real all-clear.
 */

export type SafeBrowsingResult = {
  flagged: boolean;
  /** e.g. "MALWARE", "SOCIAL_ENGINEERING". Empty when not flagged. */
  threatTypes: string[];
};

export type WhoisResult = {
  domain: string;
  createdAt: string | null;
  expiresAt: string | null;
  registrantOrganization: string | null;
  registrantName: string | null;
  registrantCountry: string | null;
  /** Whatever source/whois-server field IP2Whois returns, shown as-is. */
  whoisServer: string | null;
};

export type SecurityCheckResult = {
  domain: string;
  /** null = Safe Browsing could not be checked (no key, network error, non-2xx). */
  safeBrowsing: SafeBrowsingResult | null;
  /** null = the WHOIS lookup failed or no key is configured. */
  whois: WhoisResult | null;
  /** null = both checks failed, so there is nothing honest to score. */
  trustScore: number | null;
  /** Every deduction actually applied, in plain language. */
  reasons: string[];
  /** Neutral observations that cost no points (e.g. registrant privacy on an old domain). Absent on older rooms. */
  notes?: string[];
  /** Added at intake; absent on rooms created before the verdict existed. */
  sponsorVerdict?: StoredSponsorVerdict | null;
};

/** Trust verdict stored inside `deal_chats.security_check` (see lib/ai/sponsor-verdict.ts). */
export type StoredSponsorVerdict = {
  verdict: "trusted" | "needs_verification" | "avoid";
  reasons: { code: string; weight: "avoid" | "verify" | "trust"; detail: string }[];
};
