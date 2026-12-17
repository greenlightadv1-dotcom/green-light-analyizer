import { domainOf, judgeSponsor } from "../ai/sponsor-verdict.ts";
import type { SecurityCheckResult } from "../security/types.ts";

/**
 * The sponsor verdict (ai/sponsor-verdict.ts) folded into a security check,
 * the way the email intake stores it. Shared by the Manual Analyzer so a
 * pasted offer gets the same "who is this sender?" rules, and the same
 * harmful warning, as one that arrived by email. Before this, a pasted scam
 * could only ever be warned about by Safe Browsing.
 *
 * Pure: the WHOIS age and Safe Browsing flag come from the check already run.
 */
export function withSponsorVerdict(input: {
  sender: string;
  subject?: string;
  offerText: string;
  security: SecurityCheckResult | null;
  priorPaidDeals?: number;
  now?: number;
}): SecurityCheckResult {
  const { security } = input;
  const created = security?.whois?.createdAt ? Date.parse(security.whois.createdAt) : Number.NaN;
  const now = input.now ?? Date.now();
  const sponsorVerdict = judgeSponsor({
    from: input.sender,
    subject: input.subject ?? "",
    bodyText: input.offerText,
    domainAgeDays: Number.isFinite(created) ? Math.max(0, Math.floor((now - created) / 86_400_000)) : null,
    flaggedByLookup: security?.safeBrowsing?.flagged === true,
    priorPaidDeals: input.priorPaidDeals ?? 0,
  });
  const base: SecurityCheckResult = security ?? {
    domain: domainOf(input.sender) ?? input.sender,
    safeBrowsing: null,
    whois: null,
    trustScore: null,
    reasons: [],
  };
  return { ...base, sponsorVerdict };
}
