/**
 * Free consumer webmail: anyone can open an address here in a minute. Not a
 * fraud signal by itself, but the domain's age and reputation are Google's or
 * Microsoft's, not the sender's, so they must never be read as the sender's.
 */
export const FREE_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "aol.com",
  "icloud.com",
  "proton.me",
  "protonmail.com",
  "mail.com",
  "gmx.com",
  "yandex.com",
  "live.com",
  "msn.com",
]);

export function isFreeEmailDomain(domain: string): boolean {
  return FREE_EMAIL_DOMAINS.has(domain.toLowerCase());
}
