"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { RiskBadge } from "@/components/deals/RiskBadge";
import { HarmWarning } from "@/components/deals/HarmWarning";
import { ScreenshotReader } from "@/components/analyzer/ScreenshotReader";
import { emitG } from "@/components/g/events";
import { useTranslation } from "@/components/LocaleProvider";
import { CREATOR_COMMISSION } from "@/lib/plans";
import { creatorNetFromDollars } from "@/lib/wallet/money";
import {
  analyzeOffer,
  createDealFromAnalysis,
  type AnalyzerState,
  type CreateDealState,
} from "./actions";
import { NextSteps } from "@/components/analyzer/NextSteps";
import { PriceSteps } from "@/components/analyzer/PriceSteps";

/** Element ids the "what next" steps point at. */
const FORM_ID = "analyzer-form";
const COMPANY_CHECK_ID = "analyzer-company-check";

/** "Analyze another offer": empty the form and take the creator back to its first field. */
function startAnotherAnalysis() {
  const form = document.getElementById(FORM_ID);
  if (!(form instanceof HTMLFormElement)) return;
  form.reset();
  form.scrollIntoView({ behavior: "smooth", block: "start" });
  form.querySelector<HTMLInputElement>("#sender_email")?.focus({ preventScroll: true });
}

const selectClass =
  "h-11 w-full rounded-control border border-line-strong bg-surface px-3.5 text-sm text-fg transition focus:border-forest focus:ring-3 focus:ring-brand-green/30 dark:focus:border-brand-green focus:outline-none";

/** Dark, readable regardless of theme — native <option> popups ignore the app's light/dark CSS variables in most browsers. */
const optionClass = "bg-surface text-fg";

/** §6.2 sponsorship_type, in the order a creator is most likely to need. */
const TYPES = [
  { value: "video_dedicated", labelKey: "analyzer.typeVideoDedicated" },
  { value: "integration", labelKey: "analyzer.typeIntegration" },
  { value: "post", labelKey: "analyzer.typePost" },
  { value: "story_share", labelKey: "analyzer.typeStoryShare" },
  { value: "live_mention", labelKey: "analyzer.typeLiveMention" },
  { value: "other", labelKey: "analyzer.typeOther" },
] as const;

/** What the analysis does while the creator waits, in the order it runs. */
const STEPS = ["analyzer.stepRead", "analyzer.stepCompany", "analyzer.stepChannel", "analyzer.stepPrice"] as const;

function AnalyzeButton() {
  const { pending } = useFormStatus();
  const { t } = useTranslation();
  return (
    <div className="space-y-3">
      <Button type="submit" disabled={pending}>
        {pending ? t("analyzer.analysing") : t("analyzer.analyzeButton")}
      </Button>
      {/* Mounted only while pending, so every analysis starts at the first step. */}
      {pending ? <PendingSteps /> : null}
    </div>
  );
}

/**
 * The steps of an analysis, lit one after another while the server works, so
 * the wait reads as work being done rather than a frozen button. The server
 * reports no progress, so the steps advance on a timer and the last one stays
 * lit until the result arrives.
 */
function PendingSteps() {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 1400);
    return () => window.clearInterval(id);
  }, []);
  return (
    <ol className="space-y-1.5 text-sm" aria-live="polite">
      {STEPS.map((key, i) => (
        <li
          key={key}
          className={`flex items-center gap-2.5 transition-colors ${i === step ? "font-medium text-fg" : "text-fg-muted"}`}
        >
          <span
            aria-hidden
            className={`grid h-4 w-4 shrink-0 place-items-center rounded-full ${
              i < step ? "bg-brand-green text-ink" : i === step ? "border-2 border-brand-green motion-safe:animate-pulse" : "border border-line-strong"
            }`}
          >
            {i < step ? (
              <svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            ) : null}
          </span>
          {t(key)}
        </li>
      ))}
    </ol>
  );
}

/**
 * The numbers behind the recommendation, laid out as one short sum: what was
 * offered, the fair range, the recommended price, how far apart they are, and
 * what the creator keeps after the fee. Every figure is one the analysis or
 * the fee table already produced; nothing here is estimated.
 */
function NumbersLineUp({ offered, low, high, recommended }: { offered: number | null; low: number; high: number; recommended: number }) {
  const { t } = useTranslation();
  const money = (n: number) => `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  const gap = offered && offered > 0 ? Math.round(((recommended - offered) / offered) * 100) : null;
  // The same helper the deal room and collaboration confirm use (§38).
  const net = (creatorNetFromDollars(recommended)?.netCents ?? 0) / 100;
  const row = "flex items-baseline justify-between gap-4 py-2";
  return (
    <div className="mt-5 rounded-control border border-line bg-surface-soft px-4 py-2">
      <p className="pt-2 text-xs font-semibold uppercase tracking-wider text-fg-muted">{t("analyzer.mathTitle")}</p>
      <dl className="divide-y divide-line text-sm">
        {offered ? (
          <div className={row}>
            <dt className="text-fg-muted">{t("analyzer.mathOffered")}</dt>
            <dd className="font-medium tabular-nums text-fg" dir="ltr">{money(offered)}</dd>
          </div>
        ) : null}
        <div className={row}>
          <dt className="text-fg-muted">{t("analyzer.mathRange")}</dt>
          <dd className="tabular-nums text-fg" dir="ltr">
            {money(low)} – {money(high)}
          </dd>
        </div>
        <div className={row}>
          <dt className="text-fg-muted">{t("analyzer.mathRecommended")}</dt>
          <dd className="font-semibold tabular-nums text-fg" dir="ltr">{money(recommended)}</dd>
        </div>
        {gap !== null ? (
          <div className={row}>
            <dt className="text-fg-muted">{t("analyzer.mathGap")}</dt>
            <dd className={`font-semibold tabular-nums ${gap > 0 ? "text-accent" : "text-fg"}`} dir="ltr">
              {gap > 0 ? "+" : ""}
              {gap}%
            </dd>
          </div>
        ) : null}
        <div className={row}>
          <dt className="text-fg-muted">
            {t("analyzer.mathNet", { fee: CREATOR_COMMISSION })}
            <span className="block text-xs text-fg-muted">{t("analyzer.mathNetHint")}</span>
          </dt>
          <dd className="font-semibold tabular-nums text-fg" dir="ltr">{money(net)}</dd>
        </div>
      </dl>
      {offered ? null : <p className="pb-2 text-xs text-fg-muted">{t("analyzer.mathNoOffer")}</p>}
    </div>
  );
}

/**
 * A canned result for the UI preview. Deliberately a capped one: §7.4 holding a
 * high-value deal at yellow on self-reported geography is the behaviour most
 * worth seeing, and the hardest to describe in words.
 */
const DEMO_RESULT: NonNullable<AnalyzerState["result"]> = {
  recommended_price_usd: 2100,
  price_range_usd: { low: 1700, high: 2600 },
  risk: "yellow",
  risk_capped: true,
  reasoning:
    "Reach and engagement support a figure well above the offer, and the sponsor's target markets overlap most of the audience. The rating is held below green only because that overlap is self-reported.",
  geo_basis: "declared",
  engine: "heuristic",
  sender_email: "growth@lumenapp.example",
  sponsorship_type: "integration",
  target_countries: ["SA"],
  offer_text: "",
  quote_token: null,
  harm: null,
  offered_amount_usd: 1200,
  price_steps: [
    { key: "viewsSynced", effect: "info", params: { views: "18,400", platform: "youtube" } },
    { key: "niche", effect: "up", params: { niche: "tech" } },
    { key: "deliverable", effect: "same", params: { type: "integration" } },
    { key: "regionDeclared", effect: "down" },
    { key: "size_mid", effect: "same" },
    { key: "engagementHigh", effect: "up", params: { rate: "6.2%" } },
    { key: "targetOverlap", effect: "down", params: { pct: "64%" } },
    { key: "result", effect: "info", params: { price: "$2,100", low: "$1,700", high: "$2,600" } },
  ],
  security: {
    domain: "lumenapp.example",
    safeBrowsing: { flagged: false, threatTypes: [] },
    whois: {
      domain: "lumenapp.example",
      createdAt: "2019-03-11T00:00:00.000Z",
      expiresAt: "2027-03-11T00:00:00.000Z",
      registrantOrganization: "Lumen App Inc.",
      registrantName: "REDACTED FOR PRIVACY",
      registrantCountry: "US",
      whoisServer: "whois.example-registrar.com",
    },
    trustScore: 100,
    reasons: [],
  },
};

function trustScoreClass(score: number): string {
  if (score >= 80) {
    return "border-success/30 bg-success/10 text-success";
  }
  if (score >= 50) {
    return "border-warning/30 bg-warning/10 text-warning";
  }
  return "border-danger/30 bg-danger/10 text-danger";
}

export function AnalyzerForm({ demo = false }: { demo?: boolean }) {
  const { t } = useTranslation();
  const [state, formAction] = useActionState<AnalyzerState, FormData>(
    analyzeOffer,
    { error: null, result: null },
  );
  const [demoResult, setDemoResult] = useState<AnalyzerState["result"]>(null);
  const [createState, createAction] = useActionState<CreateDealState, FormData>(
    createDealFromAnalysis,
    { error: null },
  );

  const r = demo ? demoResult : state.result;

  return (
    <div className="space-y-4">
      <GlassPanel className="p-6">
        <form
          id={FORM_ID}
          action={demo ? undefined : formAction}
          onSubmit={
            demo
              ? (event) => {
                  event.preventDefault();
                  setDemoResult(DEMO_RESULT);
                }
              : undefined
          }
          className="space-y-4"
        >
          <Field
            id="sender_email"
            name="sender_email"
            type="email"
            label={t("analyzer.whoSentIt")}
            placeholder="brand@company.com"
            required
          />

          <div className="space-y-1.5">
            <label
              htmlFor="message_text"
              className="block text-sm font-medium text-fg-muted"
            >
              {t("analyzer.theOffer")}
            </label>
            <textarea
              id="message_text"
              name="message_text"
              rows={7}
              maxLength={20000}
              required
              placeholder={t("analyzer.offerPlaceholder")}
              className="w-full resize-y rounded-control border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-subtle transition focus:border-forest focus:ring-3 focus:ring-brand-green/30 dark:focus:border-brand-green focus:outline-none"
            />
            <ScreenshotReader textareaId="message_text" emailId="sender_email" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="sponsorship_type"
                className="block text-sm font-medium text-fg-muted"
              >
                {t("analyzer.whatTheyWant")}
              </label>
              <select
                id="sponsorship_type"
                name="sponsorship_type"
                className={selectClass}
                required
                defaultValue="integration"
              >
                {TYPES.map((type) => (
                  <option key={type.value} value={type.value} className={optionClass}>
                    {t(type.labelKey)}
                  </option>
                ))}
              </select>
            </div>

            <Field
              id="target_countries"
              name="target_countries"
              label={t("analyzer.targetCountries")}
              placeholder="EG, SA, AE"
              hint={t("analyzer.targetCountriesHint")}
            />
          </div>

          {state.error ? <Alert>{state.error}</Alert> : null}

          <AnalyzeButton />
        </form>
      </GlassPanel>

      {r?.harm ? <HarmWarning harm={r.harm} /> : null}

      {r ? (
        <GlassPanel className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-fg">{t("analyzer.recommendation")}</h2>
            <RiskBadge risk={r.risk} capped={r.risk_capped} />
          </div>

          <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="text-3xl font-semibold text-fg tabular-nums">
              ${r.recommended_price_usd.toLocaleString("en-US")}
            </p>
            <p className="text-sm text-fg-muted tabular-nums">
              {t("analyzer.fairRange", {
                low: r.price_range_usd.low.toLocaleString("en-US"),
                high: r.price_range_usd.high.toLocaleString("en-US"),
              })}
            </p>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-fg/60">
            {r.reasoning}
          </p>

          <NumbersLineUp
            offered={r.offered_amount_usd}
            low={r.price_range_usd.low}
            high={r.price_range_usd.high}
            recommended={r.recommended_price_usd}
          />

          {r.price_steps?.length ? (
            <div className="mt-4">
              <PriceSteps steps={r.price_steps} />
            </div>
          ) : null}

          {/* Feature 6: G explains this result. Only the result itself is
              sent, as the user's own message; the offer text never is. */}
          <button
            type="button"
            onClick={() =>
              emitG({
                type: "ask",
                text: t("analyzer.askGMessage", {
                  risk: r.risk,
                  price: r.recommended_price_usd.toLocaleString("en-US"),
                  reasoning: r.reasoning.slice(0, 600),
                }),
              })
            }
            className="mt-3 text-xs font-semibold text-accent underline-offset-4 hover:underline"
          >
            {t("analyzer.askG")}
          </button>

          {r.risk_capped ? (
            <p className="mt-3 rounded-control border border-warning/25 bg-warning/10 px-3 py-2 text-xs leading-relaxed text-warning">
              {t("analyzer.heldAtYellow")}
            </p>
          ) : null}

          {/*
            The engine is NVIDIA-hosted Kimi K3. When no key is configured the
            rule-based fallback answers instead, and saying so plainly is the
            point — presenting a heuristic as the AI Co-Pilot would be a lie
            about the one feature the product is sold on.
          */}
          {r.engine === "heuristic" ? (
            <p className="mt-3 text-xs leading-relaxed text-fg-muted">
              {t("analyzer.ruleBasedEstimate")}
            </p>
          ) : null}

          {createState.error ? (
            <div className="mt-5">
              <Alert>{t(createState.error)}</Alert>
            </div>
          ) : null}
          <form
            action={demo ? undefined : createAction}
            className="mt-5"
          >
            {/* Signed by analyzeOffer; the server ignores risk/price without it (D3). */}
            <input type="hidden" name="quote_token" value={r.quote_token ?? ""} />
            <input type="hidden" name="sender_email" value={r.sender_email} />
            <input type="hidden" name="offer_text" value={r.offer_text} />
            <input
              type="hidden"
              name="sponsorship_type"
              value={r.sponsorship_type}
            />
            <input
              type="hidden"
              name="target_countries"
              value={r.target_countries.join(",")}
            />
            <input type="hidden" name="risk" value={r.risk} />
            <input
              type="hidden"
              name="recommended_price_usd"
              value={r.recommended_price_usd}
            />
            {/* The next step, not an afterthought: a primary button with one
                line on what it does. */}
            <p className="mb-3 text-sm text-fg-muted">{t("analyzer.nextStepHint")}</p>
            <Button
              type={demo ? "button" : "submit"}
              variant="primary"
              fullWidth={false}
            >
              {t("analyzer.openDealRoom")}
            </Button>
          </form>

          <NextSteps
            risk={r.risk}
            harmful={r.harm?.level === "harmful"}
            priceUsd={r.recommended_price_usd}
            hasCompanyCheck={Boolean(r.security)}
            companyCheckId={COMPANY_CHECK_ID}
            onAnalyzeAnother={startAnotherAnalysis}
            demo={demo}
          />
        </GlassPanel>
      ) : null}

      {r?.security ? (
        <GlassPanel id={COMPANY_CHECK_ID} className="scroll-mt-24 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-fg">
              {t("analyzer.domainSecurityCheck")}
            </h2>
            {r.security.trustScore !== null ? (
              <span
                className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${trustScoreClass(r.security.trustScore)}`}
              >
                {t("analyzer.trustPercent", { score: r.security.trustScore })}
              </span>
            ) : (
              <span className="rounded-full border border-fg/15 px-2.5 py-1 text-xs text-fg-muted">
                {t("analyzer.safetyScoreUnavailable")}
              </span>
            )}
          </div>

          <p className="mt-3 text-sm text-fg/60">
            {t("analyzer.domain")} <span className="text-fg">{r.security.domain}</span>
          </p>

          {r.security.reasons.length > 0 ? (
            <ul className="mt-3 space-y-1.5">
              {r.security.reasons.map((reason) => (
                <li
                  key={reason}
                  className="rounded-lg border border-warning/20 bg-warning/5 px-3 py-1.5 text-xs text-warning"
                >
                  {reason}
                </li>
              ))}
            </ul>
          ) : null}

          {r.security.notes?.length ? (
            <ul className="mt-3 space-y-1.5">
              {r.security.notes.map((note) => (
                <li key={note} className="rounded-lg border border-fg/15 px-3 py-1.5 text-xs text-fg-muted">
                  {note}
                </li>
              ))}
            </ul>
          ) : null}

          {r.security.whois ? (
            <dl className="mt-4 grid gap-x-4 gap-y-3 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-fg-muted">
                  {t("analyzer.companyOrg")}
                </dt>
                <dd className="text-sm text-fg">
                  {r.security.whois.registrantOrganization ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-fg-muted">{t("analyzer.registrantCountry")}</dt>
                <dd className="text-sm text-fg">
                  {r.security.whois.registrantCountry ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-fg-muted">{t("analyzer.domainCreated")}</dt>
                <dd className="text-sm text-fg">
                  {r.security.whois.createdAt
                    ? new Date(r.security.whois.createdAt).toLocaleDateString()
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-fg-muted">{t("analyzer.domainExpires")}</dt>
                <dd className="text-sm text-fg">
                  {r.security.whois.expiresAt
                    ? new Date(r.security.whois.expiresAt).toLocaleDateString()
                    : "—"}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="mt-4 text-xs text-fg-muted">
              {t("analyzer.whoisUnavailable")}
            </p>
          )}

          <div className="mt-4 space-y-1 border-t border-fg/8 pt-3">
            {r.security.whois?.whoisServer ? (
              <p className="text-xs text-fg-muted">
                {t("analyzer.whoisSource", { server: r.security.whois.whoisServer })}
              </p>
            ) : null}
            {!r.security.safeBrowsing ? (
              <p className="text-xs text-fg-muted">
                {t("analyzer.phishingCheckUnavailable")}
              </p>
            ) : null}
          </div>
        </GlassPanel>
      ) : null}
    </div>
  );
}
