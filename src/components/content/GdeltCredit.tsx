"use client";

import { useTranslation } from "@/components/LocaleProvider";
import { GDELT_ATTRIBUTION } from "@/lib/news/gdelt";

/**
 * GDELT's terms allow commercial use on condition that the GDELT Project is
 * cited with a link (CLAUDE.md §48). Shown wherever a GDELT headline appears.
 */
export function GdeltCredit({ className = "" }: { className?: string }) {
  const { locale } = useTranslation();
  const lead = locale === "ar" ? "بعض الأخبار من" : "Some headlines via";
  return (
    <p className={`text-xs text-fg-muted ${className}`}>
      {lead}{" "}
      <a href={GDELT_ATTRIBUTION.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
        {GDELT_ATTRIBUTION.name}
      </a>
    </p>
  );
}
