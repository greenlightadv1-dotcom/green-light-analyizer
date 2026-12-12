/**
 * The dashboard's "This week's plan": the seven days of the current week,
 * Saturday to Friday as the working week runs in Egypt and the demo shows it.
 * Dates are plain YYYY-MM-DD strings, read in UTC, so the server and the
 * browser draw the same week. Pure, so it is unit-tested.
 */
export function weekDays(todayIso: string): string[] {
  const t = Date.parse(`${todayIso.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(t)) return [];
  const dow = new Date(t).getUTCDay(); // 0 Sunday … 6 Saturday
  const sinceSaturday = (dow + 1) % 7;
  const start = t - sinceSaturday * 86_400_000;
  return Array.from({ length: 7 }, (_, i) => new Date(start + i * 86_400_000).toISOString().slice(0, 10));
}

export type SignalFact = { ok: boolean; key: string; vars?: Record<string, string | number>; checked?: boolean };

/**
 * "Why this signal", from what the deal room already holds: who sent it, the
 * measured domain checks, the offer against the fair price and what the
 * sponsor stated. Nothing is guessed; a check that did not run says nothing.
 */
export function signalFacts(
  chat: {
    company_id: string | null;
    offered_amount: number | string | null;
    recommended_price_usd: number | string | null;
    target_countries: string[] | null;
    is_likely_sponsorship: boolean;
  },
  security: { whois: { createdAt: string | null } | null; safeBrowsing: { flagged: boolean } | null } | null,
  nowMs: number,
): SignalFact[] {
  const facts: SignalFact[] = [];
  if (chat.company_id) facts.push({ ok: true, key: "company", checked: true });
  const created = security?.whois?.createdAt ? Date.parse(security.whois.createdAt) : NaN;
  if (Number.isFinite(created)) {
    const years = Math.floor((nowMs - created) / (365.25 * 86_400_000));
    facts.push(years >= 1 ? { ok: true, key: "domainOld", vars: { years }, checked: true } : { ok: false, key: "domainNew", checked: true });
  }
  if (security?.safeBrowsing) facts.push(security.safeBrowsing.flagged ? { ok: false, key: "flagged", checked: true } : { ok: true, key: "safe", checked: true });
  const o = Number(chat.offered_amount);
  const r = Number(chat.recommended_price_usd);
  if (chat.offered_amount !== null && chat.recommended_price_usd !== null && o > 0 && r > 0) {
    const ratio = o / r;
    const pct = Math.round(Math.abs(1 - ratio) * 100);
    facts.push(ratio < 0.9 ? { ok: false, key: "below", vars: { pct } } : ratio > 1.1 ? { ok: true, key: "above", vars: { pct } } : { ok: true, key: "fair" });
  }
  if (chat.target_countries?.length) facts.push({ ok: true, key: "targets", vars: { countries: chat.target_countries.join(", ") } });
  if (!chat.is_likely_sponsorship) facts.push({ ok: false, key: "spam" });
  return facts;
}
