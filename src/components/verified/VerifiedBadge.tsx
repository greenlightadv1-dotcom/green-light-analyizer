"use client";

import Link from "next/link";
import { useTranslation } from "@/components/LocaleProvider";

/**
 * The "Verified by Green Light" tag (v0.1.1). Shown only where the server
 * worked the status out from the rows (lib/verified), never from anything the
 * browser sent. With `href` it opens the public badge page, which says what
 * was checked and when.
 */
export function VerifiedBadge({ href, size = "md", short = false }: { href?: string; size?: "sm" | "md"; short?: boolean }) {
  const { t } = useTranslation();
  const cls = `inline-flex items-center gap-1.5 rounded-full border border-brand-green/40 bg-brand-green/12 font-semibold text-accent ${
    size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-3 py-1 text-xs"
  }`;
  const body = (
    <>
      <svg viewBox="0 0 20 20" aria-hidden className={size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"}>
        <circle cx="10" cy="10" r="10" fill="#62E823" />
        <path d="M5.6 10.3l2.9 2.9 5.9-6.2" fill="none" stroke="#0E1210" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {short ? t("verified.short") : t("verified.badge")}
    </>
  );
  return href ? (
    <Link href={href} className={`${cls} transition hover:bg-brand-green/20`} title={t("verified.badge")}>
      {body}
    </Link>
  ) : (
    <span className={cls}>{body}</span>
  );
}
