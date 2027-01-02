import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { MOBILE_TABS, NAV, isActivePath, navItemsForRole, navSectionsForRole, pageEyebrowKey, sectionLabelKey } from "./nav.ts";

/** Mobile navigation: one link list, filtered by role, shared by Sidebar and drawer. */

const hrefs = (role: "creator" | "company" | "admin") => navItemsForRole(role).map((i) => i.href);

test("creator sees exactly the creator links, in order", () => {
  assert.deepEqual(hrefs("creator"), ["/dashboard", "/onboarding", "/g-room", "/inbox", "/opportunities", "/collaborations", "/analyzer", "/know-your-worth", "/media-kit", "/portfolio", "/content-plan", "/content", "/my-style", "/wallet", "/pricing", "/subscription", "/download", "/support", "/settings"]);
});

test("company sees exactly the company links, in order", () => {
  assert.deepEqual(hrefs("company"), ["/dashboard", "/onboarding", "/inbox", "/discover", "/briefs", "/shortlists", "/collaborations", "/wallet", "/team", "/pricing", "/download", "/settings"]);
});

test("admin sees every link but the party-only pages, including the admin pages", () => {
  assert.deepEqual(hrefs("admin"), NAV.map((i) => i.href).filter((h) => !["/onboarding", "/briefs", "/shortlists", "/team", "/opportunities", "/portfolio", "/g-room", "/content-plan", "/content", "/my-style", "/wallet", "/subscription"].includes(h)));
  for (const href of ["/admin/users", "/admin/requests", "/admin/verification", "/admin/taxonomy", "/admin/relays", "/admin/replies", "/admin/news", "/admin/broadcast", "/admin/promo-codes", "/admin/violations", "/admin/system", "/admin/wallet"]) {
    assert.ok(hrefs("admin").includes(href), href);
  }
});

test("unauthorized links never appear", () => {
  for (const role of ["creator", "company"] as const) {
    assert.ok(!hrefs(role).some((h) => h.startsWith("/admin")), `${role} must not see admin pages`);
  }
  assert.ok(!hrefs("creator").includes("/discover"), "Discover is company/admin only");
  assert.ok(!hrefs("creator").includes("/briefs"), "Briefs are company only");
  assert.ok(!hrefs("company").includes("/opportunities"), "Opportunities are creator only");
  for (const href of ["/analyzer", "/know-your-worth", "/media-kit", "/support"]) assert.ok(!hrefs("company").includes(href), href);
});

test("every link has a translation key that exists in every dictionary", () => {
  for (const locale of ["en", "ar", "fr", "es", "de"]) {
    const dict = readFileSync(new URL(`../../lib/i18n/dictionaries/${locale}.ts`, import.meta.url), "utf8");
    for (const item of NAV) {
      const key = item.labelKey.split(".")[1];
      assert.match(dict, new RegExp(`\\n    ${key}: `), `${locale} lacks ${item.labelKey}`);
    }
    for (const key of ["openMenu", "closeMenu", "navigation"]) {
      assert.match(dict, new RegExp(`\\n    ${key}: `), `${locale} lacks topbar.${key}`);
    }
  }
});

test("active state matches the page and the pages beneath it, not prefixes", () => {
  assert.ok(isActivePath("/inbox", "/inbox"));
  assert.ok(isActivePath("/inbox/abc", "/inbox"));
  assert.ok(isActivePath("/preview/inbox/abc", "/preview/inbox"));
  assert.equal(isActivePath("/inboxes", "/inbox"), false);
  assert.equal(isActivePath("/admin/users", "/admin/system"), false);
});

test("Sidebar and the mobile drawer both render the shared list, and nothing else defines one", () => {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
  for (const file of ["./Sidebar.tsx", "./MobileNav.tsx"]) {
    const source = read(file);
    assert.match(source, /<NavLinks\b/, `${file} must render NavLinks`);
    assert.ok(!/roles:\s*\[/.test(source), `${file} must not define its own role list`);
  }
  assert.match(read("./NavLinks.tsx"), /navSectionsForRole\(role\)/);
});

test("each layout gives the desktop Sidebar and the mobile menu the same role and link prefix", () => {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
  // TopBar renders MobileNav from the same profile.role and basePath it is given.
  assert.match(read("./TopBar.tsx"), /<MobileNav role=\{profile\.role\} basePath=\{basePath\} locked=\{isCreatorLocked\(profile\)\} \/>/);
  const app = read("../../app/(app)/layout.tsx");
  assert.match(app, /<Sidebar role=\{profile\.role\} name=\{profile\.full_name\} avatarUrl=\{profile\.avatar_url\} locked=\{isCreatorLocked\(profile\)\} \/>/);
  assert.match(app, /<TopBar profile=\{profile\} \/>/);
  const preview = read("../../app/preview/layout.tsx");
  assert.match(preview, /<Sidebar role=\{mockProfile\.role\} name=\{mockProfile\.full_name\} basePath="\/preview" \/>/);
  assert.match(preview, /<TopBar profile=\{mockProfile\} basePath="\/preview" demo \/>/);
});

test("for every role, the drawer and the Sidebar list the same authorized links", () => {
  // Both render <NavLinks role={role}>, whose only source is navItemsForRole.
  for (const role of ["creator", "company", "admin"] as const) {
    const items = navItemsForRole(role);
    assert.ok(items.length > 0);
    for (const item of items) assert.ok(item.roles.includes(role), `${item.href} leaked to ${role}`);
    assert.deepEqual(items, NAV.filter((i) => i.roles.includes(role)));
  }
});

test("sections regroup the same links: nothing added, dropped or duplicated, every heading translated", () => {
  for (const role of ["creator", "company", "admin"] as const) {
    const grouped = navSectionsForRole(role).flatMap((g) => g.items.map((i) => i.href));
    assert.deepEqual([...grouped].sort(), [...hrefs(role)].sort(), role);
    assert.equal(new Set(grouped).size, grouped.length, role);
  }
  const keys = new Set<string>();
  for (const role of ["creator", "company", "admin"] as const) {
    for (const g of navSectionsForRole(role)) {
      const k = sectionLabelKey(g.section, role);
      if (k) keys.add(k.split(".")[1]);
    }
    for (const tab of MOBILE_TABS[role]) keys.add(tab.labelKey.split(".")[1]);
  }
  keys.add("tabMore");
  keys.add("tabG");
  for (const locale of ["en", "ar", "fr", "es", "de"]) {
    const dict = readFileSync(new URL(`../../lib/i18n/dictionaries/${locale}.ts`, import.meta.url), "utf8");
    for (const key of keys) assert.match(dict, new RegExp(`\\n    ${key}: `), `${locale} lacks nav.${key}`);
  }
});

test("the phone tab bar only links to pages the role can already see", () => {
  for (const role of ["creator", "company", "admin"] as const) {
    for (const tab of MOBILE_TABS[role]) assert.ok(hrefs(role).includes(tab.href), `${role}: ${tab.href}`);
  }
});

test("admins see the admin pages under one Administration heading", () => {
  const admin = navSectionsForRole("admin").find((g) => g.section === "admin");
  assert.ok(admin && admin.items.every((i) => i.href.startsWith("/admin/")));
  assert.equal(navSectionsForRole("creator").some((g) => g.section === "admin"), false);
});

test("the page heading names the page's sidebar group, per role", () => {
  assert.equal(pageEyebrowKey("/dashboard", "creator"), "nav.dashboard");
  assert.equal(pageEyebrowKey("/preview/inbox/abc", "creator"), "nav.sectionDeals");
  assert.equal(pageEyebrowKey("/briefs/new", "company"), "nav.sectionCampaigns");
  assert.equal(pageEyebrowKey("/settings", "company"), "nav.sectionAccount");
  assert.equal(pageEyebrowKey("/media-kit", "admin"), "nav.sectionMarketplace");
  assert.equal(pageEyebrowKey("/admin/users", "admin"), "nav.sectionAdmin");
  // No role yet: the page's own name. Pages outside the menu: nothing.
  assert.equal(pageEyebrowKey("/settings", null), "nav.settings");
  assert.equal(pageEyebrowKey("/notifications", "creator"), null);
});

test("content tools sit together under Content creation (2026-12-28)", () => {
  const create = navSectionsForRole("creator").find((g) => g.section === "create");
  assert.deepEqual(create?.items.map((i) => i.href), ["/content-plan", "/content", "/my-style"]);
  assert.equal(sectionLabelKey("create", "creator"), "nav.sectionCreate");
  assert.equal(navSectionsForRole("company").some((g) => g.section === "create"), false);
});

test("rarely used pages sit under More, and money pages together (2026-12-18 tidy-up)", () => {
  const group = (role: "creator" | "company", section: string) =>
    navSectionsForRole(role).find((g) => g.section === section)?.items.map((i) => i.href) ?? [];
  assert.deepEqual(group("creator", "more"), ["/pricing", "/download", "/support"]);
  assert.deepEqual(group("creator", "money"), ["/wallet", "/subscription"]);
  assert.deepEqual(group("company", "money"), ["/wallet"]);
  assert.equal(sectionLabelKey("more", "creator"), "nav.sectionMore");
  assert.equal(sectionLabelKey("money", "company"), "nav.sectionMoney");
  // The fold opens by itself on its own pages and shows its unread dots.
  const links = readFileSync(new URL("./NavLinks.tsx", import.meta.url), "utf8");
  assert.match(links, /section === "more"/);
  assert.match(links, /open=\{holdsCurrent\}/);
  assert.match(links, /count=\{unread\}/);
});
