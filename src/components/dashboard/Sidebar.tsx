"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { GLamp } from "@/components/g/GLamp";
import { emitG } from "@/components/g/events";
import { useTranslation } from "@/components/LocaleProvider";
import type { Role } from "@/lib/types/database";
import { NavLinks } from "./NavLinks";

/**
 * The desktop rail: deep forest in both themes, like the landing page's
 * forest sections, with G waiting at the foot (the 2026-12-12 in-app
 * redesign). The links are the shared NavLinks in their light-on-dark tone.
 */
export function Sidebar({
  role,
  basePath = "",
}: {
  role: Role;
  /** Prefix for every link. Used by the UI preview to stay within /preview. */
  basePath?: string;
}) {
  const { t } = useTranslation();
  return (
    <aside className="app-rail sticky top-4 hidden h-[calc(100vh-2rem)] w-64 shrink-0 flex-col overflow-y-auto p-3 lg:flex">
      <Link href={`${basePath}/dashboard`} className="mb-6 block w-fit rounded-full px-3 pt-2 focus-visible:focus-ring">
        <Logo variant="dark" size={36} priority />
      </Link>

      <NavLinks role={role} basePath={basePath} tone="forest" />

      <div className="mt-auto pt-6">
      <div className="app-rail-g">
        <div className="flex items-center gap-3">
          <GLamp size={36} />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">{t("appShell.rail.title")}</p>
            <p className="text-xs leading-snug text-white/75">{t("appShell.rail.line")}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => emitG({ type: "open" })}
          className="mt-3 h-9 w-full rounded-full bg-brand-green text-sm font-semibold text-ink transition-transform hover:-translate-y-px active:scale-[0.98] focus-visible:focus-ring"
        >
          {t("appShell.rail.cta")}
        </button>
      </div>
      </div>
    </aside>
  );
}
