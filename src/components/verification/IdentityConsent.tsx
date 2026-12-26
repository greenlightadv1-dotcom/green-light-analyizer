"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useTranslation } from "@/components/LocaleProvider";

/**
 * The separate, explicit consent before the identity camera opens (owner's
 * decision, 2026-12-26; migration 0061): what is collected, why, who looks at
 * it, where it is kept and when it is deleted. The camera buttons stay
 * disabled until the box is ticked, and every identity image is sent with the
 * consent, which the server requires and records once on the case.
 */
export function IdentityConsent({ alreadyGiven, children }: { alreadyGiven: boolean; children: (consent: boolean) => ReactNode }) {
  const { t, locale } = useTranslation();
  const [agreed, setAgreed] = useState(alreadyGiven);
  const privacyHref = locale === "ar" ? "/privacy/ar" : "/privacy";
  return (
    <div className="space-y-4">
      <section aria-labelledby="identity-consent-h" className="space-y-2 rounded-card border border-line bg-surface-soft p-4 text-sm leading-relaxed text-fg-secondary">
        <h4 id="identity-consent-h" className="text-sm font-semibold text-fg">{t("identityConsent.title")}</h4>
        <ul className="list-disc space-y-1 ps-5">
          <li>{t("identityConsent.what")}</li>
          <li>{t("identityConsent.why")}</li>
          <li>{t("identityConsent.who")}</li>
          <li>{t("identityConsent.where")}</li>
          <li>{t("identityConsent.deleted")}</li>
        </ul>
        <p className="text-xs text-fg-muted">
          {t("identityConsent.more")}{" "}
          <Link href={privacyHref} target="_blank" className="font-semibold text-accent underline-offset-4 hover:underline">{t("identityConsent.privacy")}</Link>
        </p>
        <label className="flex items-start gap-2 pt-1 text-fg">
          <input
            type="checkbox"
            name="identity_consent_box"
            checked={agreed}
            disabled={alreadyGiven}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-1 h-4 w-4 accent-brand-green"
          />
          <span>{t("identityConsent.box")}</span>
        </label>
        {!agreed ? <p className="text-xs text-fg-muted">{t("identityConsent.needed")}</p> : null}
      </section>
      {children(agreed)}
    </div>
  );
}
