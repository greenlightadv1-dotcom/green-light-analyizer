"use client";

import { useTranslation } from "@/components/LocaleProvider";
import { CONSENT_FIELD } from "@/lib/terms-consent";

/**
 * "I have read and agree to the Terms of Use and the Privacy Policy" — the
 * one consent box every sign-up and the one-time prompt share. Unticked by
 * default and required. The two links open in a new tab so a half-filled form
 * is never lost. Controlled when `checked` is passed (the Google / Apple
 * buttons wait on it), plain form field otherwise.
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
  /** Uncontrolled only: keep the tick after a failed submit re-renders the form. */
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  error?: string | null;
}) {
  const { t } = useTranslation();
  const controlled = checked !== undefined;
  const link = "font-semibold text-accent underline underline-offset-2 hover:no-underline";
  return (
    <div>
      <label
        htmlFor={id}
        className={`flex cursor-pointer items-start gap-3 rounded-control border px-3.5 py-3 text-sm leading-relaxed text-fg transition-colors ${
          error ? "border-danger/60 bg-danger/5" : "border-line bg-surface-muted/60 hover:border-line-strong"
        }`}
      >
        <input
          id={id}
          type="checkbox"
          name={CONSENT_FIELD}
          required
          {...(controlled ? { checked, onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange?.(e.target.checked) } : { defaultChecked })}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded accent-brand-green"
        />
        <span>
          {t("consent.labelPre")}{" "}
          <a href="/terms" target="_blank" rel="noopener" className={link}>
            {t("consent.terms")}
            <span className="sr-only"> {t("consent.newTab")}</span>
          </a>{" "}
          {t("consent.and")}
          {t("consent.and").length > 1 ? " " : ""}
          <a href="/privacy" target="_blank" rel="noopener" className={link}>
            {t("consent.privacy")}
            <span className="sr-only"> {t("consent.newTab")}</span>
          </a>
          .
        </span>
      </label>
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
