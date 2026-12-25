"use client";

import Link from "next/link";
import { useTranslation } from "@/components/LocaleProvider";
import { NavIcon } from "@/components/ui/NavIcon";

export type QuickAction = { href: string; labelKey: string; descKey: string };

/**
 * The dashboard's shortcuts: the few pages a role opens most, one tap from
 * home. Each is a small icon over its name, with a one-line reason to go there
 * in small type beneath. Links only, no figures, so nothing here can disagree
 * with the page it opens.
 */
export function QuickActions({ actions, basePath = "" }: { actions: readonly QuickAction[]; basePath?: string }) {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="quick-actions" className="mb-6">
      <h2 id="quick-actions" className="sr-only">{t("dashboard.quickActions")}</h2>
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-4">
        {actions.map((a) => (
          <li key={a.href}>
            <Link
              href={`${basePath}${a.href}`}
              className="group flex h-full flex-col items-center gap-1.5 rounded-control border border-line bg-surface px-3 py-3.5 text-center transition-colors hover:border-forest/30 hover:bg-lime-soft focus-visible:focus-ring"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-control bg-lime-soft text-accent transition-colors group-hover:bg-surface">
                <NavIcon href={a.href} className="h-5 w-5" />
              </span>
              <span className="text-sm font-semibold leading-tight text-fg">{t(a.labelKey)}</span>
              <span className="line-clamp-2 text-xs leading-snug text-fg-muted">{t(a.descKey)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export const CREATOR_ACTIONS: readonly QuickAction[] = [
  { href: "/analyzer", labelKey: "nav.analyzer", descKey: "dashboard.qa.analyzer" },
  { href: "/opportunities", labelKey: "nav.opportunities", descKey: "dashboard.qa.opportunities" },
  { href: "/media-kit", labelKey: "nav.mediaKit", descKey: "dashboard.qa.mediaKit" },
  { href: "/content", labelKey: "nav.content", descKey: "dashboard.qa.content" },
];

export const COMPANY_ACTIONS: readonly QuickAction[] = [
  { href: "/discover", labelKey: "nav.discover", descKey: "dashboard.qa.discover" },
  { href: "/briefs", labelKey: "nav.briefs", descKey: "dashboard.qa.briefs" },
  { href: "/shortlists", labelKey: "nav.shortlists", descKey: "dashboard.qa.shortlists" },
  { href: "/collaborations", labelKey: "nav.collaborations", descKey: "dashboard.qa.collaborations" },
];

export const ADMIN_ACTIONS: readonly QuickAction[] = [
  { href: "/admin/requests", labelKey: "nav.adminRequests", descKey: "dashboard.qa.adminRequests" },
  { href: "/admin/verification", labelKey: "nav.adminVerification", descKey: "dashboard.qa.adminVerification" },
  { href: "/admin/users", labelKey: "nav.adminUsers", descKey: "dashboard.qa.adminUsers" },
  { href: "/admin/violations", labelKey: "nav.adminViolations", descKey: "dashboard.qa.adminViolations" },
  { href: "/admin/relays", labelKey: "nav.adminRelays", descKey: "dashboard.qa.adminRelays" },
  { href: "/admin/broadcast", labelKey: "nav.adminBroadcast", descKey: "adminPages.dashboard.broadcast" },
  { href: "/inbox", labelKey: "nav.inbox", descKey: "dashboard.qa.adminInbox" },
  { href: "/collaborations", labelKey: "nav.collaborations", descKey: "dashboard.qa.adminCollaborations" },
  { href: "/admin/system", labelKey: "nav.adminSystem", descKey: "dashboard.qa.adminSystem" },
];
