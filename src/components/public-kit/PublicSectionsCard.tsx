"use client";

import { useActionState } from "react";
import { useTranslation } from "@/components/LocaleProvider";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { savePublicVisibility } from "@/app/(app)/portfolio/actions";
import { VISIBILITY_FIELDS, type VisibilityField } from "@/lib/portfolio/rules";
import type { ActionResult } from "@/lib/ui/action-result";
import { BTN_GHOST, BTN_PRIMARY } from "@/components/collab/ui";

/**
 * "What your public media kit shows" (CLAUDE.md §55): one switch per section
 * of /p/<slug>. Shown on the Media kit page next to the share link, where a
 * creator looks for it, and on the Portfolio page as before.
 */
export function PublicSectionsCard({
  visibility,
  publicPath,
  demo = false,
  className = "",
}: {
  visibility: Record<VisibilityField, boolean>;
  publicPath: string | null;
  demo?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const [state, save, saving] = useActionState<ActionResult | null, FormData>(savePublicVisibility, null);
  return (
    <GlassPanel className={`h-fit space-y-3 p-5 ${className}`}>
      <h2 className="text-base font-semibold text-fg">{t("portfolio.visTitle")}</h2>
      <p className="text-xs leading-relaxed text-fg-muted">{t("portfolio.visBody")}</p>
      <form action={save} className="space-y-3">
        <fieldset className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
          <legend className="sr-only">{t("portfolio.visTitle")}</legend>
          {VISIBILITY_FIELDS.map((k) => (
            <label key={k} className="flex items-center gap-2 text-sm text-fg">
              <input type="checkbox" name="show" value={k} defaultChecked={visibility[k]} />
              {t(`portfolio.vis.${k}`)}
            </label>
          ))}
        </fieldset>
        <button type="submit" disabled={saving || demo} className={BTN_PRIMARY}>{t("portfolio.visSave")}</button>
        {state ? (
          <p role={state.ok ? "status" : "alert"} className={`text-sm ${state.ok ? "text-success" : "text-danger"}`}>
            {state.ok ? t("portfolio.visSaved") : t(state.errorKey)}
          </p>
        ) : null}
      </form>
      {publicPath ? (
        <a href={publicPath} target="_blank" rel="noopener noreferrer" className={`${BTN_GHOST} w-full`}>{t("portfolio.viewPublic")}</a>
      ) : (
        <p className="text-xs text-fg-muted">{t("portfolio.noSlug")}</p>
      )}
    </GlassPanel>
  );
}
