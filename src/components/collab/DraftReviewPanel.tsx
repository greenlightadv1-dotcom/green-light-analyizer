"use client";

import { reviewDeliverable, submitDeliverable } from "@/app/(app)/collaborations/actions";
import { useTranslation } from "@/components/LocaleProvider";
import { ConfirmActionForm } from "@/components/ui/ConfirmActionForm";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { addWorkingDays } from "@/lib/collab/payments";
import { deliverableActions, LIMITS } from "@/lib/collab/rules";
import type { Collaboration, Deliverable } from "@/lib/types/database";
import { BTN_GHOST, BTN_PRIMARY, Status, TextArea, TextInput } from "./ui";

/**
 * Content review before posting, inside the Deal Room (v0.1.2). The same
 * draft steps as the collaboration page, with the same server actions, so the
 * database functions of 0026/0062 stay the only rule: the creator submits a
 * link or a note once the fee is paid, the company approves or asks for
 * changes, and a draft nobody answered for 3 working days counts as approved
 * (applied when the room opens and every morning).
 */
export function DraftReviewPanel({
  side,
  collaboration: c,
  deliverables,
}: {
  side: "creator" | "company" | null;
  collaboration: Collaboration;
  deliverables: Deliverable[];
}) {
  const { t, locale } = useTranslation();
  if (c.status !== "active" && c.status !== "completed") return null;
  const tag = locale === "ar" ? "ar-EG" : "en-GB";
  const when = (d: Date) =>
    d.toLocaleString(tag, { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo" });
  const feePaid = c.fee_paid_at !== null;

  return (
    <GlassPanel className="p-5">
      <h2 className="text-base font-semibold text-fg">{t("draftReview.title")}</h2>
      <p className="mt-1 text-xs leading-relaxed text-fg-muted">{t("draftReview.lead")}</p>
      {!feePaid && c.status === "active" ? <p className="mt-3 text-sm text-fg-secondary">{t("draftReview.feeFirst")}</p> : null}

      {deliverables.length === 0 ? (
        <p className="mt-3 text-sm text-fg-muted">{t("draftReview.noDrafts")}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {deliverables.map((d) => {
            const a = side ? deliverableActions(side, c.status, d, feePaid) : null;
            const dh = { collaboration_id: c.id, deliverable_id: d.id };
            return (
              <li key={d.id} className="space-y-2 py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span dir="auto" className="font-medium [overflow-wrap:anywhere] text-fg">{d.title}</span>
                  <Status status={d.status} />
                </div>
                {d.revision_count ? <p className="text-xs text-fg-muted">{t("draftReview.revisions", { count: d.revision_count + 1 })}</p> : null}

                {d.submission_url || d.submission_note ? (
                  <div className="rounded-control border border-line bg-surface-muted p-3">
                    {d.submission_url ? (
                      <a href={d.submission_url} target="_blank" rel="noopener noreferrer nofollow" className="font-medium text-info underline">
                        {t("draftReview.openDraft")}
                      </a>
                    ) : null}
                    {d.submission_note ? <p dir="auto" className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere] text-fg">{d.submission_note}</p> : null}
                  </div>
                ) : null}

                {d.status === "submitted" && d.submitted_at ? (
                  <p className="text-xs font-medium text-fg">{t("draftReview.reviewBy", { date: when(addWorkingDays(new Date(d.submitted_at), 3)) })}</p>
                ) : null}
                {d.status === "approved" ? (
                  <p className="text-xs text-success">
                    {d.approved_deemed ? t("draftReview.deemed") : d.approved_at ? t("draftReview.approvedOn", { date: new Date(d.approved_at).toLocaleDateString(tag, { day: "numeric", month: "long" }) }) : null}
                  </p>
                ) : null}
                {d.review_note && d.status === "revision_requested" ? (
                  <div className="rounded-control border border-warning/30 bg-warning/5 p-3">
                    <p className="text-xs text-fg-muted">{t("draftReview.changesAsked")}</p>
                    <p dir="auto" className="whitespace-pre-wrap [overflow-wrap:anywhere] text-fg">{d.review_note}</p>
                  </div>
                ) : null}

                {a?.submit ? (
                  <ConfirmActionForm
                    action={submitDeliverable}
                    hidden={dh}
                    trigger={{ labelKey: "collab.c.submit" }}
                    triggerClassName={BTN_PRIMARY}
                    titleKey="collab.c.submitTitle"
                    bodyKey="collab.c.submitBody"
                    confirmKey="collab.c.submitConfirm"
                    successKey="collab.c.submittedDone"
                    className="space-y-3 rounded-control border border-line p-3"
                  >
                    <TextInput id={`room-url-${d.id}`} name="url" type="url" labelKey="collab.c.url" dir="ltr" maxLength={500} pattern="https://.*" defaultValue={d.submission_url ?? ""} />
                    <TextArea id={`room-note-${d.id}`} name="note" labelKey="collab.c.note" maxLength={LIMITS.note} rows={2} />
                  </ConfirmActionForm>
                ) : null}

                {a?.review ? (
                  <div className="flex flex-wrap gap-2">
                    <ConfirmActionForm
                      action={reviewDeliverable}
                      hidden={{ ...dh, decision: "approve" }}
                      trigger={{ labelKey: "collab.c.approve" }}
                      triggerClassName={BTN_PRIMARY}
                      titleKey="collab.c.approveTitle"
                      bodyKey="collab.c.approveBody"
                      confirmKey="collab.c.approveConfirm"
                      successKey="collab.c.approvedDone"
                      className="flex flex-wrap items-center gap-2"
                    />
                    <details className="w-full rounded-control border border-line p-3">
                      <summary className="cursor-pointer text-sm text-fg">{t("collab.c.requestRevision")}</summary>
                      <ConfirmActionForm
                        action={reviewDeliverable}
                        hidden={{ ...dh, decision: "revise" }}
                        trigger={{ labelKey: "collab.c.requestRevision" }}
                        triggerClassName={BTN_GHOST}
                        titleKey="collab.c.revisionTitle"
                        bodyKey="collab.c.revisionBody"
                        confirmKey="collab.c.revisionConfirm"
                        successKey="collab.c.revisionSent"
                        className="mt-3 space-y-3"
                      >
                        <TextArea id={`room-rnote-${d.id}`} name="note" labelKey="collab.c.reviewNote" required maxLength={LIMITS.note} rows={3} />
                      </ConfirmActionForm>
                    </details>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </GlassPanel>
  );
}
