"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { useTranslation } from "@/components/LocaleProvider";
import { RiskBadge } from "@/components/deals/RiskBadge";
import { OfferForecast } from "@/components/deals/OfferForecast";
import type { ForecastKit } from "@/lib/deals/offer-forecast";
import type { SponsorshipType } from "@/lib/types/database";
import {
  previewOfferToCreator,
  sendOfferToCreator,
  type OfferPreviewState,
  type SendOfferState,
} from "./actions";

const selectClass =
  "h-11 w-full rounded-control border border-line-strong bg-surface px-3.5 text-sm text-fg transition focus:border-forest focus:ring-3 focus:ring-brand-green/30 dark:focus:border-brand-green focus:outline-none";

const TYPES: SponsorshipType[] = ["video_dedicated", "integration", "post", "story_share", "live_mention", "other"];

function PreviewButton() {
  const { t } = useTranslation();
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} fullWidth={false}>
      {pending ? t("authPages.offer.previewing") : t("authPages.offer.preview")}
    </Button>
  );
}

function SendButton() {
  const { t } = useTranslation();
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} variant="ghost" fullWidth={false}>
      {pending ? t("authPages.offer.sending") : t("authPages.offer.send")}
    </Button>
  );
}

/**
 * The second step. Its own action state, so a refusal (an expired preview, a
 * rate limit, a failed write) is shown here instead of the click doing nothing.
 */
function SendOfferForm({ result }: { result: NonNullable<OfferPreviewState["result"]> }) {
  const [state, sendAction] = useActionState<SendOfferState, FormData>(sendOfferToCreator, {
    error: null,
  });
  return (
    <form action={sendAction} className="space-y-3">
      <input type="hidden" name="creator_id" value={result.creator_id} />
      <input type="hidden" name="offer_text" value={result.offer_text} />
      <input type="hidden" name="sponsorship_type" value={result.sponsorship_type} />
      <input type="hidden" name="target_countries" value={result.target_countries.join(",")} />
      <input type="hidden" name="risk" value={result.risk} />
      <input type="hidden" name="recommended_price_usd" value={result.recommended_price_usd} />
      <input type="hidden" name="offered_amount" value={result.offered_amount ?? ""} />
      <input type="hidden" name="quote_token" value={result.quote_token ?? ""} />
      {state.error ? <Alert>{state.error}</Alert> : null}
      <SendButton />
    </form>
  );
}

/**
 * Per-creator "send an offer" control on /discover (§3, §5.1).
 *
 * Two steps, deliberately mirroring the Manual Analyzer: `previewOfferToCreator`
 * only calls the Co-Pilot and returns a result, persisting nothing; a second,
 * explicit submit (`sendOfferToCreator`) is what actually opens the room. A
 * company should see the same price/risk read a creator would get pasting the
 * identical offer into their own analyzer, before committing to send it.
 *
 * Before either step, the price-and-views forecast (v0.1.0, OfferForecast)
 * follows the deliverable, amount and target countries as they are typed.
 */
export function OfferPanel({
  creatorId,
  creatorName,
  forecastKit = null,
}: {
  creatorId: string;
  creatorName: string;
  /** The kit the offer is priced on (Discover's page reads it); null when the creator has none. */
  forecastKit?: ForecastKit | null;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<SponsorshipType>("integration");
  const [offered, setOffered] = useState("");
  const [targets, setTargets] = useState("");
  const [state, formAction] = useActionState<OfferPreviewState, FormData>(
    previewOfferToCreator,
    { error: null, result: null },
  );

  if (!open) {
    return (
      <Button fullWidth={false} onClick={() => setOpen(true)}>
        {t("authPages.offer.sendAnOffer")}
      </Button>
    );
  }

  const r = state.result;

  return (
    <div className="w-full max-w-md space-y-3 rounded-control border border-fg/10 bg-fg/5 p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-fg-muted">
          {t("authPages.offer.offerTo", { name: creatorName })}
        </p>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs text-fg-muted hover:text-fg/70"
        >
          {t("authPages.offer.cancel")}
        </button>
      </div>

      <form action={formAction} className="space-y-3">
        <input type="hidden" name="creator_id" value={creatorId} />
        <input type="hidden" name="creator_name" value={creatorName} />

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor={`sponsorship_type-${creatorId}`}
              className="block text-sm font-medium text-fg-muted"
            >
              {t("authPages.offer.whatYouWant")}
            </label>
            <select
              id={`sponsorship_type-${creatorId}`}
              name="sponsorship_type"
              className={selectClass}
              required
              value={type}
              onChange={(e) => setType(e.target.value as SponsorshipType)}
            >
              {TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(`authPages.offer.types.${type}`)}
                </option>
              ))}
            </select>
          </div>

          <Field
            id={`offered_amount-${creatorId}`}
            name="offered_amount"
            type="number"
            min="0"
            step="1"
            label={t("authPages.offer.yourOffer")}
            placeholder={t("authPages.offer.offerPh")}
            value={offered}
            onChange={(e) => setOffered(e.target.value)}
          />
        </div>

        <Field
          id={`target_countries-${creatorId}`}
          name="target_countries"
          label={t("authPages.offer.targetCountries")}
          placeholder="EG, SA, AE"
          hint={t("authPages.offer.targetHint")}
          value={targets}
          onChange={(e) => setTargets(e.target.value)}
        />

        <OfferForecast kit={forecastKit} type={type} offered={offered} targets={targets} />

        <div className="space-y-1.5">
          <label
            htmlFor={`message_text-${creatorId}`}
            className="block text-sm font-medium text-fg-muted"
          >
            {t("authPages.offer.yourMessage")}
          </label>
          <textarea
            id={`message_text-${creatorId}`}
            name="message_text"
            rows={4}
            maxLength={20000}
            required
            placeholder={t("authPages.offer.messagePh")}
            className="w-full resize-y rounded-control border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-subtle transition focus:border-forest focus:ring-3 focus:ring-brand-green/30 dark:focus:border-brand-green focus:outline-none"
          />
        </div>

        {state.error ? <Alert>{state.error}</Alert> : null}

        <PreviewButton />
      </form>

      {r ? (
        <div className="space-y-3 border-t border-fg/8 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-fg">
              {t("authPages.offer.recommendation")}
            </p>
            <RiskBadge risk={r.risk} capped={r.risk_capped} />
          </div>

          <p className="text-lg font-semibold text-fg tabular-nums">
            ${r.recommended_price_usd.toLocaleString("en-US")}{" "}
            <span className="text-xs font-normal text-fg-muted">
              {t("authPages.offer.fairRange")} ${r.price_range_usd.low.toLocaleString("en-US")}–$
              {r.price_range_usd.high.toLocaleString("en-US")}
            </span>
          </p>

          <p className="text-xs leading-relaxed text-fg-muted">
            {r.reasoning}
          </p>

          {r.engine === "heuristic" ? (
            <p className="text-xs leading-relaxed text-fg-muted">
              {t("authPages.offer.heuristic")}
            </p>
          ) : null}

          <SendOfferForm result={r} />
        </div>
      ) : null}
    </div>
  );
}
