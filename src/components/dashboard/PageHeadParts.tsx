"use client";

import { usePathname } from "next/navigation";
import { GLamp } from "@/components/g/GLamp";
import { useTranslation } from "@/components/LocaleProvider";
import { pageEyebrowKey } from "./nav";
import { useShellRole } from "./ShellRole";

export function PageEyebrow() {
  const pathname = usePathname();
  const role = useShellRole();
  const { t } = useTranslation();
  const key = pageEyebrowKey(pathname, role);
  if (!key) return null;
  return <p className="page-eyebrow mb-2">{t(key)}</p>;
}

/** G beside every page title: the same light as the assistant, looking on. */
export function PageHeadG({ compact = false }: { compact?: boolean }) {
  return (
    <span className="page-head-g hidden sm:inline-flex" aria-hidden>
      <GLamp size={compact ? 34 : 44} />
    </span>
  );
}
