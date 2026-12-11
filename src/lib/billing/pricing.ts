/**
 * Subscription pricing by region (pure, no I/O).
 *
 * The country comes from the CDN's IP header on the server; the browser adds
 * its time zone in a cookie. Comparing the two is the only VPN signal we have
 * without paying for an IP-intelligence service, so it is a heuristic: it
 * catches a connection routed to a country the device is not in, and misses a
 * VPN exit in the same country or a device set to match the VPN. When the two
 * disagree we show the international price and ask the person to turn the VPN
 * off, never a silent downgrade or a refusal.
 */

export const MENA_PRICE_USD = 7;
export const INTERNATIONAL_PRICE_USD = 12;
export const FREE_MONTHS = 1;

/** Arab League members. */
export const MENA_COUNTRIES: ReadonlySet<string> = new Set([
  "DZ", "BH", "KM", "DJ", "EG", "IQ", "JO", "KW", "LB", "LY", "MR", "MA", "OM", "PS", "QA", "SA", "SO", "SD", "SY", "TN", "AE", "YE",
]);

/** IANA zones that belong to those countries (one per country is enough to compare). */
const ZONE_COUNTRY: Readonly<Record<string, string>> = {
  "Africa/Cairo": "EG", "Asia/Riyadh": "SA", "Asia/Dubai": "AE", "Asia/Muscat": "OM", "Asia/Qatar": "QA",
  "Asia/Kuwait": "KW", "Asia/Bahrain": "BH", "Asia/Baghdad": "IQ", "Asia/Amman": "JO", "Asia/Beirut": "LB",
  "Asia/Damascus": "SY", "Asia/Gaza": "PS", "Asia/Hebron": "PS", "Africa/Tripoli": "LY", "Africa/Tunis": "TN",
  "Africa/Algiers": "DZ", "Africa/Casablanca": "MA", "Africa/El_Aaiun": "MA", "Africa/Khartoum": "SD",
  "Africa/Mogadishu": "SO", "Africa/Djibouti": "DJ", "Africa/Nouakchott": "MR", "Asia/Aden": "YE",
  "Indian/Comoro": "KM",
};

export type Region = "mena" | "international";
export type RegionAssessment = {
  region: Region;
  priceUsd: number;
  /** IP country and device time zone point at different regions. */
  suspectedVpn: boolean;
  ipCountry: string | null;
  zoneCountry: string | null;
};

export function priceForRegion(region: Region): number {
  return region === "mena" ? MENA_PRICE_USD : INTERNATIONAL_PRICE_USD;
}

/** Country an IANA zone belongs to when it is one of ours; null for any other zone. */
export function zoneCountry(timeZone: string | null | undefined): string | null {
  return (timeZone && ZONE_COUNTRY[timeZone]) || null;
}

function cleanCountry(code: string | null | undefined): string | null {
  const c = (code ?? "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(c) ? c : null;
}

/**
 * Decide the price region.
 *  - No IP country (local dev, unknown): international, not flagged.
 *  - IP in the Arab region and the device zone is an Arab zone: MENA.
 *  - IP in the Arab region but the zone is elsewhere (or the reverse): the
 *    signals disagree, so international and flagged.
 *  - Both outside: international.
 * No time zone reported (cookie not set yet) is not treated as a mismatch.
 */
export function assessRegion(ipCountry: string | null | undefined, timeZone: string | null | undefined): RegionAssessment {
  const ip = cleanCountry(ipCountry);
  const zone = zoneCountry(timeZone);
  const ipMena = ip !== null && MENA_COUNTRIES.has(ip);
  const hasZone = !!timeZone;
  const zoneMena = zone !== null;

  const mismatch = ip !== null && hasZone && ipMena !== zoneMena;
  const region: Region = ipMena && !mismatch ? "mena" : "international";
  return { region, priceUsd: priceForRegion(region), suspectedVpn: mismatch, ipCountry: ip, zoneCountry: zone };
}
