import Link from "next/link";
import type { ReactNode } from "react";
import { ThemedLogo } from "@/components/brand/ThemedLogo";
import { GlassPanel } from "@/components/ui/GlassPanel";
import {
  ENTITY_NAME,
  LEGAL_LAST_UPDATED,
} from "@/lib/constants/legal";

/** The page's own words that are not part of the document. */
const CHROME = {
  en: {
    updated: "Last updated",
    terms: "Terms of Service",
    privacy: "Privacy Policy",
    home: "Home",
    other: "اقرأ النسخة العربية",
    note: "This document is published in Arabic and English. For users who live in Egypt, or who are consumers under Egyptian law, the Arabic text governs; for all other users the English text governs (Terms of Service, section 17).",
  },
  ar: {
    updated: "آخر تحديث",
    terms: "شروط الاستخدام",
    privacy: "سياسة الخصوصية",
    home: "الرئيسية",
    other: "Read in English",
    note: "هذا المستند منشور باللغتين العربية والإنجليزية. للمستخدمين المقيمين في مصر، أو الذين يُعدّون مستهلكين وفقًا للقانون المصري، يكون النص العربي هو الحاكم؛ ولجميع المستخدمين الآخرين يكون النص الإنجليزي هو الحاكم (شروط الاستخدام، البند 17).",
  },
} as const;

/**
 * Shared shell for /terms and /privacy and their Arabic versions /terms/ar
 * and /privacy/ar (legal review, 2026-12-26: Consumer Protection Law
 * 181/2018 art. 5 requires an Arabic text).
 *
 * Server components, deliberately: these are the pages in the product a
 * crawler and a compliance reviewer must be able to read with no JavaScript
 * and no session. That also means no `t()`: each language is its own page,
 * written out in full, so a translated term of art is reviewed as text.
 */
export function LegalPage({
  title,
  summary,
  lastUpdated = LEGAL_LAST_UPDATED,
  lang = "en",
  otherHref,
  children,
}: {
  title: string;
  summary: string;
  /** Defaults to the Terms' date; the Privacy Policy passes its own. */
  lastUpdated?: string;
  /** The document's language. Arabic is laid out right to left. */
  lang?: "en" | "ar";
  /** The same document in the other language. */
  otherHref?: string;
  children: ReactNode;
}) {
  const c = CHROME[lang];
  const base = lang === "ar" ? "/ar" : "";
  return (
    <div lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} className="mx-auto w-full max-w-3xl px-5 py-10 sm:py-14">
      <header className="mb-8">
        <Link href="/" className="inline-block">
          <ThemedLogo size={36} />
        </Link>

        <h1 className="mt-7 text-3xl font-semibold tracking-tight text-fg">
          {title}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-fg-muted">
          {summary}
        </p>
        <p className="mt-4 font-mono text-xs text-fg-muted">
          {c.updated} {lastUpdated}
        </p>
        {otherHref ? (
          <p className="mt-3 text-sm">
            <Link href={otherHref} hrefLang={lang === "ar" ? "en" : "ar"} className="font-semibold text-accent underline underline-offset-2">
              {c.other}
            </Link>
          </p>
        ) : null}
      </header>

      <GlassPanel className="p-6 sm:p-9">
        <article
          className="
            text-sm leading-relaxed text-fg/75
            [&_h2]:mt-9 [&_h2]:mb-3 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-fg
            [&>h2:first-child]:mt-0
            [&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:text-fg
            [&_p]:mt-3
            [&_ul]:mt-3 [&_ul]:space-y-2 [&_ul]:ps-5 [&_ul]:list-disc
            [&_ol]:mt-3 [&_ol]:space-y-2 [&_ol]:ps-5 [&_ol]:list-decimal
            [&_li]:ps-1
            [&_strong]:font-semibold [&_strong]:text-fg
            [&_code]:rounded [&_code]:border [&_code]:border-fg/10 [&_code]:bg-fg/5
            [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs
            [&_a]:text-accent [&_a]:underline [&_a]:underline-offset-2
          "
        >
          {children}
        </article>
      </GlassPanel>

      <footer className="mt-8 flex flex-wrap items-center justify-between gap-4 text-xs text-fg-muted">
        <div className="flex flex-wrap gap-4">
          <Link href={`/terms${base}`} className="transition hover:text-fg/70">
            {c.terms}
          </Link>
          <Link href={`/privacy${base}`} className="transition hover:text-fg/70">
            {c.privacy}
          </Link>
          <Link href="/" className="transition hover:text-fg/70">
            {c.home}
          </Link>
        </div>
        <p>
          © {new Date().getFullYear()} {ENTITY_NAME}
        </p>
      </footer>

      <p className="mt-6 text-xs leading-relaxed text-fg-muted">{c.note}</p>
    </div>
  );
}
