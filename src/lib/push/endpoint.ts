/**
 * Web Push endpoints must belong to a real browser push service. The server
 * later POSTs to the stored URL, so an arbitrary https host would be a blind
 * SSRF primitive.
 */
const HOSTS = [
  "fcm.googleapis.com",
  "android.googleapis.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
];
const SUFFIXES = [".push.apple.com", ".notify.windows.com", ".push.services.mozilla.com"];

export function isPushServiceEndpoint(value: string): boolean {
  let u: URL;
  try {
    u = new URL(value);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.username || u.password) return false;
  if (u.port && u.port !== "443") return false;
  const h = u.hostname.toLowerCase();
  return HOSTS.includes(h) || SUFFIXES.some((s) => h.endsWith(s));
}
