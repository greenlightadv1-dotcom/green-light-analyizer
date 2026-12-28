import type { Role } from "@/lib/types/database";

/**
 * The app's navigation, defined once. Both the desktop Sidebar and the mobile
 * drawer render from navItemsForRole(), so a link or a role rule can never be
 * added to one and forgotten in the other.
 *
 * This is navigation only, not access control: every page and server action
 * re-checks the caller's role server-side (requireRole / requireProfile).
 *
 * Pure — no React, no "use client" — so it is unit-tested directly
 * (nav.test.ts).
 */

/**
 * Sections are headings over a flat list. `work` is labelled per role (Deals /
 * Campaigns / Marketplace); the others share one label. `money` keeps the
 * wallet and the subscription together. `more` holds the pages people open
 * rarely (pricing, the app download, support): NavLinks folds it under one
 * "More" row, which opens by itself when one of its pages is the current one.
 * The 2026-12-18 tidy-up: sixteen creator links read as one long column.
 * `create` ("Content creation", owner-requested 2026-12-28) gathers every
 * content-making tool for creators: the Content Plan, the ideas board and My
 * style (content style, voice from videos, news niches).
 */
export type NavSection = "overview" | "work" | "create" | "profile" | "admin" | "money" | "account" | "more";
export const NAV_SECTIONS: readonly NavSection[] = ["overview", "work", "create", "profile", "admin", "money", "account", "more"];

export type NavItem = {
  href: string;
  labelKey: string;
  roles: Role[];
  section: NavSection;
  /** Where an admin sees this link, when it differs (admins have no profile). */
  adminSection?: NavSection;
};

export const NAV: readonly NavItem[] = [
  { href: "/dashboard", labelKey: "nav.dashboard", roles: ["creator", "company", "admin"], section: "overview" },
  // Onboarding checklist (feature 2); the page redirects an admin away.
  { href: "/onboarding", labelKey: "nav.onboarding", roles: ["creator", "company"], section: "overview" },
  // G room (owner-requested 2026-12-28): its own item, not inside Content creation.
  { href: "/g-room", labelKey: "nav.gRoom", roles: ["creator"], section: "overview" },
  { href: "/inbox", labelKey: "nav.inbox", roles: ["creator", "company", "admin"], section: "work" },
  { href: "/discover", labelKey: "nav.discover", roles: ["company", "admin"], section: "work" },
  // Collaboration lifecycle: companies write briefs, creators see invitations
  // and published briefs, both sides (and admins, read-only) track the work.
  { href: "/opportunities", labelKey: "nav.opportunities", roles: ["creator"], section: "work" },
  { href: "/briefs", labelKey: "nav.briefs", roles: ["company"], section: "work" },
  { href: "/shortlists", labelKey: "nav.shortlists", roles: ["company"], section: "work" },
  { href: "/collaborations", labelKey: "nav.collaborations", roles: ["creator", "company", "admin"], section: "work" },
  { href: "/analyzer", labelKey: "nav.analyzer", roles: ["creator", "admin"], section: "work" },
  // "Know your worth" calculator: a public page (also linked from the landing), listed here for creators.
  { href: "/know-your-worth", labelKey: "nav.knowWorth", roles: ["creator", "admin"], section: "work" },
  { href: "/media-kit", labelKey: "nav.mediaKit", roles: ["creator", "admin"], section: "profile", adminSection: "work" },
  { href: "/portfolio", labelKey: "nav.portfolio", roles: ["creator"], section: "profile" },
  { href: "/content-plan", labelKey: "nav.contentPlan", roles: ["creator"], section: "create" },
  { href: "/content", labelKey: "nav.content", roles: ["creator"], section: "create" },
  { href: "/my-style", labelKey: "nav.myStyle", roles: ["creator"], section: "create" },
  { href: "/admin/users", labelKey: "nav.adminUsers", roles: ["admin"], section: "admin" },
  { href: "/admin/requests", labelKey: "nav.adminRequests", roles: ["admin"], section: "admin" },
  { href: "/admin/verification", labelKey: "nav.adminVerification", roles: ["admin"], section: "admin" },
  { href: "/admin/violations", labelKey: "nav.adminViolations", roles: ["admin"], section: "admin" },
  { href: "/admin/wallet", labelKey: "nav.adminWallet", roles: ["admin"], section: "admin" },
  { href: "/admin/relays", labelKey: "nav.adminRelays", roles: ["admin"], section: "admin" },
  // Invite reply tracking (owner request, 2026-12-25).
  { href: "/admin/replies", labelKey: "nav.adminReplies", roles: ["admin"], section: "admin" },
  { href: "/admin/taxonomy", labelKey: "nav.adminTaxonomy", roles: ["admin"], section: "admin" },
  { href: "/admin/news", labelKey: "nav.adminNews", roles: ["admin"], section: "admin" },
  { href: "/admin/broadcast", labelKey: "nav.adminBroadcast", roles: ["admin"], section: "admin" },
  { href: "/admin/promo-codes", labelKey: "nav.adminPromoCodes", roles: ["admin"], section: "admin" },
  { href: "/admin/system", labelKey: "nav.adminSystem", roles: ["admin"], section: "admin" },
  // Wallet: escrow for in-app deals (0050). Admins use /admin/wallet instead.
  { href: "/wallet", labelKey: "nav.wallet", roles: ["creator", "company"], section: "money" },
  { href: "/team", labelKey: "nav.team", roles: ["company"], section: "account" },
  { href: "/pricing", labelKey: "nav.pricing", roles: ["creator", "company", "admin"], section: "more" },
  // Creator-side, like the Media Kit: the page itself enforces the same rule
  // (requireCreatorFeatures), so this list only decides what is shown.
  { href: "/subscription", labelKey: "nav.subscription", roles: ["creator"], section: "money" },
  { href: "/download", labelKey: "nav.download", roles: ["creator", "company", "admin"], section: "more" },
  { href: "/support", labelKey: "nav.support", roles: ["creator", "admin"], section: "more" },
  { href: "/settings", labelKey: "nav.settings", roles: ["creator", "company", "admin"], section: "account" },
];

/** Dictionary key for a section heading; `overview` has none (it is the top). */
export function sectionLabelKey(section: NavSection, role: Role): string | null {
  if (section === "overview") return null;
  if (section === "work") return role === "creator" ? "nav.sectionDeals" : role === "company" ? "nav.sectionCampaigns" : "nav.sectionMarketplace";
  if (section === "money") return "nav.sectionMoney";
  if (section === "more") return "nav.sectionMore";
  if (section === "create") return "nav.sectionCreate";
  return section === "profile" ? "nav.sectionProfile" : section === "admin" ? "nav.sectionAdmin" : "nav.sectionAccount";
}

/** A role's links grouped by section, in display order, empty sections dropped. */
export function navSectionsForRole(role: Role): { section: NavSection; items: NavItem[] }[] {
  const items = navItemsForRole(role);
  const sectionOf = (i: NavItem) => (role === "admin" && i.adminSection ? i.adminSection : i.section);
  return NAV_SECTIONS.map((section) => ({ section, items: items.filter((i) => sectionOf(i) === section) })).filter((g) => g.items.length);
}

/**
 * The phone tab bar: the three destinations each role uses most, plus G and
 * "More" (the full list in the drawer). Every entry is also in NAV, so the
 * bar can never show a link the role may not see.
 */
export const MOBILE_TABS: Record<Role, readonly { href: string; labelKey: string }[]> = {
  creator: [
    { href: "/dashboard", labelKey: "nav.tabHome" },
    { href: "/inbox", labelKey: "nav.tabInbox" },
    { href: "/collaborations", labelKey: "nav.tabCollabs" },
  ],
  company: [
    { href: "/dashboard", labelKey: "nav.tabHome" },
    { href: "/discover", labelKey: "nav.tabDiscover" },
    { href: "/briefs", labelKey: "nav.tabBriefs" },
  ],
  admin: [
    { href: "/dashboard", labelKey: "nav.tabHome" },
    { href: "/admin/users", labelKey: "nav.tabAccounts" },
    { href: "/admin/verification", labelKey: "nav.tabVerify" },
  ],
};

/** The links a role may see, in display order. */
export function navItemsForRole(role: Role): NavItem[] {
  return NAV.filter((item) => item.roles.includes(role));
}

/** True when `pathname` is `href` or a page beneath it. */
export function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * The page's place in the app, shown over its title the way the landing page
 * labels its sections: the sidebar group it belongs to, or the page's own
 * name for the overview pages. Pages outside the menu show nothing.
 */
export function pageEyebrowKey(pathname: string, role: Role | null): string | null {
  const path = pathname.replace(/^\/preview(?=\/|$)/, "") || "/";
  const item = [...NAV]
    .filter((i) => isActivePath(path, i.href))
    .sort((a, b) => b.href.length - a.href.length)[0];
  if (!item) return null;
  if (!role) return item.labelKey;
  const section = role === "admin" && item.adminSection ? item.adminSection : item.section;
  if (section === "overview") return item.labelKey;
  return sectionLabelKey(section, role) ?? item.labelKey;
}
