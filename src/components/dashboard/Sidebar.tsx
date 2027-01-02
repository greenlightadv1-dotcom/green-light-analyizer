"use client";

import Link from "next/link";
import { ThemedLogo } from "@/components/brand/ThemedLogo";
import { UserAvatar } from "./UserAvatar";
import { useTranslation } from "@/components/LocaleProvider";
import type { Role } from "@/lib/types/database";
import { NavLinks } from "./NavLinks";

/**
 * The desktop rail, as in the approved demo: a light card with the brand,
 * the role's links (forest pill on the current page, lime counts) and the
 * signed-in account at its foot.
 */
export function Sidebar({
  role,
  name = "",
  avatarUrl = null,
  basePath = "",
  locked = false,
}: {
  role: Role;
  /** A creator without an active subscription (the paid tools show a lock). */
  locked?: boolean;
  /** The account's display name, shown at the foot of the rail. */
  name?: string;
  /** The picture uploaded on the Media Kit; the name's first letter when none. */
  avatarUrl?: string | null;
  /** Prefix for every link. Used by the UI preview to stay within /preview. */
  basePath?: string;
}) {
  const { t } = useTranslation();
  return (
    <aside className="app-rail sticky top-4 hidden h-[calc(100vh-2rem)] w-64 shrink-0 flex-col overflow-y-auto p-4 lg:flex">
      <Link href={`${basePath}/dashboard`} className="mb-4 flex w-fit items-center gap-2.5 rounded-full px-2 pt-1.5 text-base font-bold text-fg focus-visible:focus-ring">
        <ThemedLogo size={34} />
        <span>Green Light</span>
      </Link>

      <NavLinks role={role} basePath={basePath} locked={locked} />

      <div className="mt-auto pt-6">
        <div className="app-me">
          <UserAvatar name={name} avatarUrl={avatarUrl} />
          <div className="min-w-0">
            <p className="truncate font-semibold text-fg">{name}</p>
            <p className="text-xs text-fg-muted">{t(`appShell.roles.${role}`)}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
