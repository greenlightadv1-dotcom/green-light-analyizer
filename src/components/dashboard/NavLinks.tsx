"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { usePathname } from "next/navigation";
import { useTranslation } from "@/components/LocaleProvider";
import type { Role } from "@/lib/types/database";
import { NavIcon } from "@/components/ui/NavIcon";
import { NotificationDot } from "@/components/ui/NotificationDot";
import type { BadgeHref } from "@/lib/notifications/rules";
import { isActivePath, navSectionsForRole, sectionLabelKey } from "./nav";
import { useNavBadges } from "./useNavBadges";

/**
 * The role-filtered link list, shared by the desktop Sidebar and the mobile
 * drawer so both always show exactly the same links (nav.ts). Sections are
 * plain headings over the list: nothing is collapsed or nested, so every
 * destination is visible and one click away.
 */
export function NavLinks({
  role,
  basePath = "",
  onNavigate,
  tone = "default",
}: {
  role: Role;
  /** Prefix for every link. Used by the UI preview to stay within /preview. */
  basePath?: string;
  /** Called when a link is chosen — the mobile drawer closes itself on it. */
  onNavigate?: () => void;
  /** `forest`: white text on the dark forest rail (sidebar and drawer). */
  tone?: "default" | "forest";
}) {
  const pathname = usePathname();
  const { t } = useTranslation();
  const badges = useNavBadges(basePath);
  const dark = tone === "forest";

  return (
    <nav className="flex flex-col">
      {navSectionsForRole(role).map(({ section, items }, index) => {
        const heading = sectionLabelKey(section, role);
        return (
          <div
            key={section}
            role="group"
            aria-label={heading ? t(heading) : undefined}
            // A hairline and extra space open every group after the first, so the
            // list reads as a few labelled blocks rather than one long column.
            className={index === 0 ? "" : `mt-4 border-t pt-4 ${dark ? "border-white/10" : "border-line"}`}
          >
            {heading ? (
              // The heading is a label, not a link: smaller, bold, spaced and
              // marked with a lime bar, so it cannot be mistaken for a menu item.
              <p className={`mb-2 flex items-center gap-2 px-4 text-xs font-bold uppercase tracking-wider ${dark ? "text-white/70" : "text-fg-muted"}`}>
                <span aria-hidden className="h-3 w-1 rounded-full bg-brand-green" />
                {t(heading)}
              </p>
            ) : null}
            <ul className="flex flex-col gap-0.5">
              {items.map((item) => {
                const href = `${basePath}${item.href}`;
                const active = isActivePath(pathname, href);
                const count = badges[item.href as BadgeHref] ?? 0;
                return (
                  <li key={item.href}>
                    <Link
                      href={href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={`relative flex items-center justify-between gap-2 rounded-full px-4 py-2 text-sm transition-colors focus-visible:focus-ring ${
                        active
                          ? dark
                            ? "font-semibold text-ink"
                            : "font-semibold text-white dark:text-ink"
                          : dark
                            ? "text-white/80 hover:bg-white/10 hover:text-white"
                            : "text-fg-secondary hover:bg-surface-hover hover:text-fg"
                      }`}
                    >
                      {active ? (
                        // One pill that slides between links as the page changes
                        // (the 2026-12-12 redesign), with the lime light under it.
                        <motion.span
                          layoutId={`nav-pill${onNavigate ? "-drawer" : ""}`}
                          aria-hidden
                          className={`nav-pill absolute inset-0 rounded-full ${dark ? "bg-brand-green" : "bg-forest dark:bg-brand-green"}`}
                          transition={{ type: "spring", stiffness: 420, damping: 36 }}
                        />
                      ) : null}
                      <span className="relative flex min-w-0 items-center gap-3">
                        <NavIcon href={item.href} className={`h-[18px] w-[18px] ${active ? "" : dark ? "text-white/60" : "text-fg-muted"}`} />
                        <span className="truncate">{t(item.labelKey)}</span>
                      </span>
                      <NotificationDot className="relative" count={count} label={t("notifications.navUnread", { count })} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
