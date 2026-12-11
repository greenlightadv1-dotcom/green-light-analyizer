/** Which install instructions to show. Pure, from the user-agent string. */
export type DeviceKind = "iphone" | "android" | "windows" | "mac" | "other";

export function detectDevice(userAgent: string, maxTouchPoints = 0): DeviceKind {
  const ua = userAgent || "";
  if (/iPhone|iPad|iPod/i.test(ua)) return "iphone";
  // iPadOS 13+ reports itself as a Mac but has a touch screen.
  if (/Macintosh/i.test(ua) && maxTouchPoints > 1) return "iphone";
  if (/Android/i.test(ua)) return "android";
  if (/Windows/i.test(ua)) return "windows";
  if (/Macintosh|Mac OS X/i.test(ua)) return "mac";
  return "other";
}
