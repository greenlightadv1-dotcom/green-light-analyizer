/**
 * Which one-line tip G shows for a page (the in-app redesign, 2026-12-12).
 * Pure, so it is unit-tested; the copy lives under appShell.tips.* in the
 * dictionaries. The UI preview's /preview prefix is ignored.
 */
const SEGMENT_TIPS: Record<string, string> = {
  dashboard: "dashboard",
  onboarding: "onboarding",
  inbox: "inbox",
  discover: "discover",
  opportunities: "opportunities",
  briefs: "briefs",
  shortlists: "shortlists",
  collaborations: "collaborations",
  analyzer: "analyzer",
  "media-kit": "mediaKit",
  portfolio: "portfolio",
  "content-plan": "contentPlan",
  content: "content",
  notifications: "notifications",
  settings: "settings",
  wallet: "wallet",
  subscription: "subscription",
  support: "support",
  team: "team",
  pricing: "pricing",
  download: "download",
  admin: "admin",
};

export function pageTipKey(pathname: string): string {
  const parts = pathname.split("?")[0].split("/").filter(Boolean);
  if (parts[0] === "preview") parts.shift();
  const [first, second] = parts;
  if (first === "inbox" && second) return "appShell.tips.dealRoom";
  const tip = first ? SEGMENT_TIPS[first] : undefined;
  return `appShell.tips.${tip ?? "fallback"}`;
}
