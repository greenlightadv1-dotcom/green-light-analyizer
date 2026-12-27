"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/Button";
import { ConfirmFirstEmail } from "@/components/deals/ConfirmFirstEmail";
import { CopyButton } from "@/components/ui/CopyButton";
import { useTranslation } from "@/components/LocaleProvider";
import { maskSensitiveData } from "@/lib/mask";
import { sendMessage, generateReply, type ReplyDraftState, type SendMessageState } from "./actions";

const RULE_LABEL_KEYS: Record<string, string> = {
  email: "inbox.ruleEmail",
  phone: "inbox.rulePhone",
  social: "inbox.ruleSocial",
};

const DEMO_DRAFT =
  "Thanks for reaching out — I'd be glad to work on this. Based on my typical reach and audience fit, I'd suggest $2,100 for this deliverable. Happy to move forward once that works for you.";

function SendButton() {
  const { pending } = useFormStatus();
  const { t } = useTranslation();
  return (
    <Button type="submit" disabled={pending} fullWidth={false} className="px-6">
      {pending ? t("common.sending") : t("common.send")}
    </Button>
  );
}

function GenerateDraftButton() {
  const { pending } = useFormStatus();
  const { t } = useTranslation();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex items-center rounded-full border border-line-strong bg-surface px-3.5 py-1.5 text-xs font-medium text-fg-secondary transition-colors hover:bg-surface-hover hover:text-fg focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-50"
    >
      {pending ? t("inbox.generatingDraft") : t("inbox.generateDraft")}
    </button>
  );
}

const STAGE_KEYS: Record<string, string> = {
  discovery: "inbox.stageDiscovery",
  proposal: "inbox.stageProposal",
  counter: "inbox.stageCounter",
  hold: "inbox.stageHold",
  accept_ready: "inbox.stageAcceptReady",
  agreed: "inbox.stageAgreed",
};

const PROVENANCE_KEYS: Record<string, string> = {
  verified: "inbox.provVerified",
  synced: "inbox.provSynced",
  self_reported: "inbox.provSelfReported",
  sponsor_stated: "inbox.provSponsorStated",
  estimated: "inbox.provEstimated",
  assumption: "inbox.provAssumption",
  missing: "inbox.provMissing",
};

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

export function Composer({
  chatId,
  isCreator = false,
  replyOff = false,
  demo = false,
  onDemoSend,
}: {
  chatId: string;
  /** Shows the private-minimum field and the rate breakdown (creator only). */
  isCreator?: boolean;
  /** A no-reply or newsletter sender: show why replies are off instead of the form. */
  replyOff?: boolean;
  /**
   * UI preview mode: masks and echoes locally instead of calling the server
   * action, which needs a database the preview deployment has no keys for.
   *
   * The masking is the REAL §6.1 utility, not a stub — so the preview
   * demonstrates the actual filter. It stays a preview-only path: in the app
   * proper, masking happens server-side before persistence, because a
   * client-side filter is one devtools call away from being bypassed.
   */
  demo?: boolean;
  onDemoSend?: (maskedText: string) => void;
}) {
  const { t } = useTranslation();
  const [state, formAction] = useActionState<SendMessageState, FormData>(
    sendMessage,
    { sent: false, error: null, violation: null, relayFailed: false },
  );
  const [draftState, draftAction] = useActionState<ReplyDraftState, FormData>(
    generateReply,
    { error: null, draft: null, source: null },
  );
  const formRef = useRef<HTMLFormElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [demoViolation, setDemoViolation] = useState<string[] | null>(null);
  const [demoDraft, setDemoDraft] = useState<string | null>(null);

  const draft = demo ? demoDraft : draftState.draft;

  // The counter slider in the deal summary puts its price in here. It only
  // fills the box; sending stays the creator's own press of Send.
  useEffect(() => {
    function onCompose(event: Event) {
      const detail = (event as CustomEvent<{ chatId?: string; text?: string }>).detail;
      if (!detail || detail.chatId !== chatId || typeof detail.text !== "string" || !textareaRef.current) return;
      textareaRef.current.value = detail.text.slice(0, 4000);
      textareaRef.current.focus();
    }
    window.addEventListener("gl:compose", onCompose);
    return () => window.removeEventListener("gl:compose", onCompose);
  }, [chatId]);

  function useDraft() {
    if (!draft || !textareaRef.current) return;
    textareaRef.current.value = draft;
    textareaRef.current.focus();
  }

  function ruleList(rules: string[]) {
    return rules.map((r) => (RULE_LABEL_KEYS[r] ? t(RULE_LABEL_KEYS[r]) : r)).join(` ${t("common.and")} `);
  }

  function handleDemoSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const field = formRef.current?.elements.namedItem(
      "message_text",
    ) as HTMLTextAreaElement | null;
    const raw = field?.value.trim();
    if (!raw) return;

    const { maskedText, isMasked, matched } = maskSensitiveData(raw);
    onDemoSend?.(maskedText);
    setDemoViolation(isMasked ? matched : null);
    formRef.current?.reset();
  }

  // Clear the box once the server has accepted the message. Deliberately not
  // an optimistic update: what gets stored is the *masked* text, so echoing the
  // raw draft into the thread would show the sender something the room does
  // not actually contain.
  useEffect(() => {
    if (demo) return;
    if (!state.error) formRef.current?.reset();
    // Not sent (refused, or waiting for the address to be confirmed): the words go back in the box.
    const back = state.confirm?.text ?? state.unsentText;
    if (back && textareaRef.current) textareaRef.current.value = back;
  }, [state, demo]);

  if (replyOff) {
    return (
      <div className="rounded-control border border-line bg-surface-muted p-4" role="note">
        <p className="text-sm font-semibold text-fg">{t("inbox.replyOffTitle")}</p>
        <p className="mt-1 text-sm leading-relaxed text-fg-secondary">{t("inbox.replyOffBody")}</p>
        <button type="button" disabled className="mt-3 inline-flex min-h-11 cursor-not-allowed items-center rounded-full border border-line bg-surface px-5 text-sm font-medium text-fg-muted opacity-60">
          {t("common.send")}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div>
        <form
          action={demo ? undefined : draftAction}
          onSubmit={
            demo
              ? (event) => {
                  event.preventDefault();
                  setDemoDraft(DEMO_DRAFT);
                }
              : undefined
          }
        >
          <input type="hidden" name="chat_id" value={chatId} />
          <div className="flex flex-wrap items-end gap-2">
            <GenerateDraftButton />
            {isCreator && !demo ? (
              <label className="flex items-center gap-1.5 text-xs text-fg-muted">
                {t("inbox.privateMinimum")}
                <input
                  type="text"
                  inputMode="decimal"
                  name="private_minimum_usd"
                  autoComplete="off"
                  placeholder="$"
                  aria-describedby={`${chatId}-minimum-note`}
                  className="h-7 w-24 rounded-control border border-line-strong bg-surface px-2 text-xs text-fg focus:border-forest focus:ring-3 focus:ring-brand-green/30 focus:outline-none dark:focus:border-brand-green"
                />
              </label>
            ) : null}
          </div>
          {isCreator && !demo ? (
            <p id={`${chatId}-minimum-note`} className="mt-1 text-xs text-fg-muted">
              {t("inbox.privateMinimumNote")}
            </p>
          ) : null}
        </form>

        {!demo && draftState.error ? (
          <p className="mt-1.5 text-xs text-danger">{draftState.error}</p>
        ) : null}

        {draft ? (
          <div className="mt-2 rounded-control border border-brand-green/20 bg-brand-green/5 p-3">
            <p className="text-xs leading-relaxed text-fg/70 whitespace-pre-wrap">{draft}</p>
            {/*
              A template and a model-written reply look identical on screen,
              and they are not the same thing — one was written for this
              thread, the other is a sensible default assembled from the
              deal's own figures. Saying which is the same honesty rule §7.2
              applies to audience data.
            */}
            {!demo && draftState.source === "template" ? (
              <p className="mt-1.5 text-xs text-fg-muted">{t("inbox.draftFromTemplate")}</p>
            ) : null}
            {!demo && draftState.analysis ? (
              <div className="mt-2 space-y-1.5 border-t border-brand-green/15 pt-2 text-xs text-fg-muted">
                <p>
                  <span className="font-medium text-fg/75">{t("inbox.negotiationStage")}:</span>{" "}
                  {t(STAGE_KEYS[draftState.analysis.stage])}
                  {" · "}
                  {t("inbox.theirOffer")}:{" "}
                  {draftState.analysis.sponsorOfferUsd !== null
                    ? usd(draftState.analysis.sponsorOfferUsd)
                    : t("inbox.notStated")}
                  {draftState.analysis.targetUsd !== null ? (
                    <>
                      {" · "}
                      {t("inbox.suggestedRate")}: {usd(draftState.analysis.targetUsd)}
                      {draftState.analysis.rangeUsd
                        ? ` (${usd(draftState.analysis.rangeUsd.low)}–${usd(draftState.analysis.rangeUsd.high)})`
                        : ""}
                    </>
                  ) : (
                    <>
                      {" · "}
                      {t("inbox.noRateYet")}
                    </>
                  )}
                </p>
                <ul className="flex flex-wrap gap-1.5">
                  {draftState.analysis.factors.map((f) => (
                    <li key={f.label} className="rounded-full border border-fg/10 px-2 py-0.5">
                      {f.label}: {f.value}{" "}
                      <span className="text-fg-muted">({t(PROVENANCE_KEYS[f.provenance])})</span>
                    </li>
                  ))}
                </ul>
                {draftState.analysis.missing.length ? (
                  <p>
                    {t("inbox.missingData")}: {draftState.analysis.missing.join(", ")}
                  </p>
                ) : null}
                {draftState.analysis.assumptions.length ? (
                  <ul className="list-disc ps-4">
                    {draftState.analysis.assumptions.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                ) : null}
                {draftState.analysis.minimumApplied ? <p>{t("inbox.minimumApplied")}</p> : null}
                <p className="text-fg-muted">{t("inbox.draftOnly")}</p>
              </div>
            ) : null}
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={useDraft}
                className="rounded-lg border border-brand-green/30 bg-brand-green/10 px-2.5 py-1 text-xs font-medium text-accent transition hover:bg-brand-green/20"
              >
                {t("inbox.useDraft")}
              </button>
              <CopyButton value={draft} />
            </div>
          </div>
        ) : null}
      </div>

      {state.confirm ? <ConfirmFirstEmail chatId={chatId} pending={state.confirm} action={formAction} /> : null}

      <form
        ref={formRef}
        action={demo ? undefined : formAction}
        onSubmit={demo ? handleDemoSubmit : undefined}
        className="space-y-2.5"
      >
        <input type="hidden" name="chat_id" value={chatId} />

        <div className="flex items-end gap-2">
          <label htmlFor="message_text" className="sr-only">
            {t("inbox.message")}
          </label>
          <textarea
            ref={textareaRef}
            id="message_text"
            name="message_text"
            rows={2}
            maxLength={4000}
            required
            placeholder={t("inbox.writeReply")}
            className="min-h-11 w-full min-w-0 flex-1 resize-y rounded-control border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-subtle transition focus:border-forest focus:ring-3 focus:ring-brand-green/30 dark:focus:border-brand-green focus:outline-none"
          />
          <SendButton />
        </div>

        {state.error ? (
        <p role="alert" className="text-xs text-danger">
          {t(state.error)}
        </p>
      ) : null}

      {state.relayFailed ? (
        <p
          role="alert"
          className="rounded-control border border-warning/30 bg-warning/10 px-3 py-2 text-xs leading-relaxed text-warning"
        >
          {t("inbox.relayFailed")}
        </p>
      ) : null}

      {demoViolation ? (
        <p
          role="alert"
          className="rounded-control border border-warning/30 bg-warning/10 px-3 py-2 text-xs leading-relaxed text-warning"
        >
          {t("inbox.contactRemovedDemo", { rules: ruleList(demoViolation) })}
        </p>
      ) : null}

      {state.violation ? (
        <p
          role="alert"
          className="rounded-control border border-warning/30 bg-warning/10 px-3 py-2 text-xs leading-relaxed text-warning"
        >
          {t("inbox.contactRemovedLive", { rules: ruleList(state.violation.rules) })}
        </p>
      ) : null}

      <p className="text-xs text-fg-muted">
        {t("inbox.maskingFooterNote")}
      </p>
      </form>
    </div>
  );
}
