/**
 * A readable name for the sender of an emailed offer: the brand from the
 * domain (`deals@acme-games.com` → "Acme Games"). A free-mail address has no
 * brand in it, so it keeps the address. Pure; used only for display.
 */
const FREE_MAIL = new Set([
  "gmail.com", "googlemail.com", "yahoo.com", "outlook.com", "hotmail.com", "live.com", "icloud.com",
  "proton.me", "protonmail.com", "aol.com", "mail.com", "gmx.com", "yandex.com", "zoho.com",
]);
const TWO_PART_TLDS = new Set(["co", "com", "org", "net", "gov", "edu"]);

export function senderLabel(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 0) return email;
  const domain = email.slice(at + 1).trim().toLowerCase();
  if (!domain || FREE_MAIL.has(domain)) return email;
  const parts = domain.split(".");
  if (parts.length < 2) return email;
  let i = parts.length - 2;
  if (parts.length >= 3 && TWO_PART_TLDS.has(parts[i])) i -= 1;
  const brand = parts[i].replace(/[-_]+/g, " ").trim();
  if (!brand) return email;
  return brand.replace(/\b\p{L}/gu, (c) => c.toUpperCase());
}

/** Does a room match a search box entry (company name, email or deliverable)? */
export function matchesSearch(chat: { sender_email: string }, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return chat.sender_email.toLowerCase().includes(q) || senderLabel(chat.sender_email).toLowerCase().includes(q);
}
