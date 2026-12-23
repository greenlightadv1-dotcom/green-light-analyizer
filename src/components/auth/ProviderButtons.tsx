"use client";

import { useTranslation } from "@/components/LocaleProvider";
import type { FederatedProvider } from "@/lib/auth/federated-core";

/** Google's four-colour "G", as Google's sign-in branding guidelines ask. */
function GoogleMark() {
  return (
    <svg aria-hidden viewBox="0 0 48 48" className="h-5 w-5 shrink-0">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.5z" />
    </svg>
  );
}

function AppleMark() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 shrink-0 fill-current">
      <path d="M16.37 12.62c-.02-2.3 1.88-3.4 1.97-3.46-1.07-1.57-2.74-1.78-3.33-1.8-1.42-.14-2.77.83-3.49.83-.72 0-1.83-.81-3.01-.79-1.55.02-2.98.9-3.78 2.29-1.61 2.8-.41 6.94 1.16 9.21.77 1.11 1.68 2.36 2.88 2.31 1.16-.05 1.6-.75 3-.75 1.4 0 1.79.75 3.01.72 1.25-.02 2.03-1.13 2.79-2.25.88-1.29 1.24-2.54 1.26-2.6-.03-.01-2.42-.93-2.46-3.71zM14.08 5.86c.64-.78 1.07-1.86.95-2.94-.92.04-2.04.61-2.7 1.39-.59.69-1.11 1.79-.97 2.85 1.03.08 2.08-.52 2.72-1.3z" />
    </svg>
  );
}

const BASE =
  "group inline-flex h-12 w-full items-center justify-center gap-3 rounded-full border px-5 text-[15px] font-semibold transition-[background-color,box-shadow,transform] duration-200 hover:-translate-y-px active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green";

/**
 * "Continue with Google / Apple". Plain links to the start route: the flow is
 * a full-page redirect to the provider and back (app/auth/federated).
 */
export function ProviderButtons({
  providers,
  intent,
  journey,
  next,
  consent,
  describedBy,
}: {
  providers: FederatedProvider[];
  intent: "signin" | "signup";
  journey?: string;
  next?: string;
  /**
   * Get Started only (2026-12-23): whether the Terms and Privacy box is
   * ticked. Until it is, the buttons are shown but cannot be used; once it is,
   * the start route is told so, and refuses a sign-up without it.
   */
  consent?: boolean;
  /** The hint explaining why the buttons are not usable yet. */
  describedBy?: string;
}) {
  const { t } = useTranslation();
  if (!providers.length) return null;
  const locked = intent === "signup" && consent !== true;
  const href = (p: FederatedProvider) => {
    const q = new URLSearchParams({ intent });
    if (journey) q.set("journey", journey);
    if (next) q.set("next", next);
    if (intent === "signup" && consent) q.set("consent", "1");
    return `/auth/federated/${p}/start?${q}`;
  };
  const button = (p: FederatedProvider, look: string, children: React.ReactNode) =>
    locked ? (
      <button type="button" disabled aria-describedby={describedBy} className={`${BASE} ${look} cursor-not-allowed opacity-45 hover:translate-y-0`}>
        {children}
      </button>
    ) : (
      <a href={href(p)} className={`${BASE} ${look}`}>
        {children}
      </a>
    );
  return (
    <div className="space-y-3">
      {providers.includes("google")
        ? button(
            "google",
            "border-line-strong bg-surface text-fg shadow-[0_1px_2px_rgba(14,18,16,0.06)] hover:bg-surface-hover hover:shadow-[0_12px_28px_-18px_rgba(14,18,16,0.45)]",
            <>
              <GoogleMark />
              {t("authFlow.continueWith.google")}
            </>,
          )
        : null}
      {providers.includes("apple")
        ? button(
            "apple",
            "border-transparent bg-ink text-white hover:bg-black dark:bg-white dark:text-ink dark:hover:bg-white/90",
            <>
              <AppleMark />
              {t("authFlow.continueWith.apple")}
            </>,
          )
        : null}
    </div>
  );
}

/** The "or with email" divider between the provider buttons and the password form. */
export function OrDivider({ label }: { label: React.ReactNode }) {
  return (
    <div className="my-6 flex items-center gap-3 text-xs text-fg-muted" role="separator">
      <span className="h-px flex-1 bg-line" />
      {label}
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}
