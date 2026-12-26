"use client";

import { useState } from "react";
import { useTranslation } from "@/components/LocaleProvider";
import { CONSENT_FIELD, PRIVACY_CONSENT_FIELD } from "@/lib/terms-consent";

/**
 * Consent at every sign-up and on the one-time prompt: two separate boxes,
 * one for the Terms of Use and one for the Privacy Policy (legal review,
 * 2026-12-26; before, one box covered both). Both unticked by default and
 * required. The links open in a new tab so a half-filled form is never lost,
 * and in Arabic they open the Arabic documents.
 *
 * Controlled when `checked` is passed (the Google / Apple buttons wait on it):
 * `checked` and `onChange` then mean "both boxes are ticked". Plain form
 * fields otherwise.
 */
export function ConsentCheckbox({
  id = "accept-terms",
  checked,
  defaultChecked,
  onChange,
  error,
}: {
  id?: string;
  checked?: boolean;
  /** Uncontrolled only: keep the ticks after a failed submit re-renders the form. */
  defaultChecked?: boolean;
  onChange?: (bothChecked: boolean) => void;
  error?: string | null;
}) {
  const { t, locale } = useTranslation();
  const controlled = checked !== undefined;
  const [terms, setTerms] = useState(Boolean(checked));
  const [privacy, setPrivacy] = useState(Boolean(checked));
  const suffix = locale === "ar" ? "/ar" : "";
  const link = "font-semibold text-accent underline underline-offset-2 hover:no-underline";
  const box = `flex cursor-pointer items-start gap-3 rounded-control border px-3.5 py-3 text-sm leading-relaxed text-fg transition-colors ${
    error ? "border-danger/60 bg-danger/5" : "border-line bg-surface-muted/60 hover:border-line-strong"
  }`;
  const input = "mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded accent-brand-green";
  const describedBy = error ? `${id}-error` : undefined;

  const rows = [
    { key: "terms", name: CONSENT_FIELD, href: `/terms${suffix}`, label: t("consent.terms"), value: terms, set: setTerms, other: privacy },
    { key: "privacy", name: PRIVACY_CONSENT_FIELD, href: `/privacy${suffix}`, label: t("consent.privacy"), value: privacy, set: setPrivacy, other: terms },
  ] as const;

  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <label key={r.key} htmlFor={`${id}-${r.key}`} className={box}>
          <input
            id={`${id}-${r.key}`}
            type="checkbox"
            name={r.name}
            required
            {...(controlled
              ? {
                  checked: r.value,
                  onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                    r.set(e.target.checked);
                    onChange?.(e.target.checked && r.other);
                  },
                }
              : { defaultChecked })}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={input}
          />
          <span>
            {t("consent.labelPre")}{" "}
            <a href={r.href} target="_blank" rel="noopener" className={link}>
              {r.label}
              <span className="sr-only"> {t("consent.newTab")}</span>
            </a>
            .
          </span>
        </label>
      ))}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
