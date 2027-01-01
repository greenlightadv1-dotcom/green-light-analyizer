"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Alert } from "@/components/ui/Alert";
import { useTranslation } from "@/components/LocaleProvider";
import { summarizeInstagramAudience, type AudienceCommentsState } from "@/lib/media-kit/actions";

function ReadButton() {
  const { pending } = useFormStatus();
  const { t } = useTranslation();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex items-center rounded-full border border-line-strong bg-surface px-3.5 py-1.5 text-xs font-medium text-fg-secondary transition-colors hover:bg-surface-hover hover:text-fg focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-50"
    >
      {pending ? t("audienceComments.reading") : t("audienceComments.button")}
    </button>
  );
}

/**
 * "What your audience says" (instagram_manage_comments): the comments under
 * the creator's latest Instagram posts, summed up by the AI on request.
 * Nothing is stored, so the summary shows until the page is left.
 */
export function AudienceCommentsPanel() {
  const { t, locale } = useTranslation();
  const [state, formAction] = useActionState<AudienceCommentsState, FormData>(summarizeInstagramAudience, {
    error: null,
    result: null,
  });
  const result = state.result;

  return (
    <div className="rounded-control border border-line bg-surface-soft p-3.5">
      <p className="text-sm font-medium text-fg-muted">{t("audienceComments.title")}</p>
      <p className="mt-1.5 text-xs leading-relaxed text-fg-muted">{t("audienceComments.lead")}</p>

      <form action={formAction} className="mt-3">
        <input type="hidden" name="language" value={locale === "ar" ? "ar" : "en"} />
        <ReadButton />
      </form>

      {state.error ? (
        <div className="mt-2.5">
          <Alert>{t(state.error)}</Alert>
        </div>
      ) : null}

      {result ? (
        <div className="mt-3 space-y-2.5">
          <p className="text-xs text-accent">{t(`audienceComments.mood.${result.mood}`)}</p>
          <p className="text-sm leading-relaxed text-fg">{result.summary}</p>
          {result.likes.length ? (
            <div>
              <p className="text-xs font-medium text-fg-muted">{t("audienceComments.likes")}</p>
              <ul className="mt-1 list-disc space-y-0.5 ps-5 text-xs text-fg">
                {result.likes.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {result.asks.length ? (
            <div>
              <p className="text-xs font-medium text-fg-muted">{t("audienceComments.asks")}</p>
              <ul className="mt-1 list-disc space-y-0.5 ps-5 text-xs text-fg">
                {result.asks.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="text-xs text-fg-muted">{t("audienceComments.basedOn", { count: result.commentCount })}</p>
        </div>
      ) : null}
    </div>
  );
}
