import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ConfirmActionForm } from "@/components/ui/ConfirmActionForm";
import { AdminDocButton } from "@/components/verification/AdminDocButton";
import { requireReviewer } from "@/lib/verification/reviewer";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { displayNames } from "@/lib/collab/queries";
import { utcStamp } from "@/lib/ui/format";
import { FIELDS, missingDocuments, missingFields } from "@/lib/verification/rules";
import { duplicateMatches, writeMatchKeys } from "@/lib/verification/match-keys-server";
import { VERIFICATION_TONE } from "@/lib/verification/display";
import { addInternalNote, flagForEnhancedReview, resendActivation, reviewVerification } from "../actions";
import { siteUrl } from "@/lib/constants/site";
import { WhatsAppActivationButton } from "@/components/verification/WhatsAppActivationButton";
import { approvedWhatsAppText, whatsappDigits } from "@/lib/verification/whatsapp";
import { T } from "@/components/ui/T";
import { TTextarea } from "@/components/ui/TField";

const SIGNAL_LABEL = { id_number: "ID document number", name_dob: "legal name and date of birth", phone: "WhatsApp number", registration_number: "commercial registration number", tax_number: "tax number" } as const;

export const metadata: Metadata = { title: "Verification case" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const btn = "h-9 rounded-chip px-3 text-xs font-medium focus-visible:focus-ring";
const field = "w-full rounded-control border border-line bg-surface-muted px-3 py-2 text-sm text-fg";

/**
 * One case, for an admin. Documents are never embedded or linked directly:
 * each "View" issues a 5-minute signed URL and records the view.
 */
export default async function AdminVerificationCase({ params }: { params: Promise<{ id: string }> }) {
  const { admin, reviewer } = await requireReviewer();
  if (!reviewer) notFound();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();
  const { data: c } = await supabase.from("verification_cases").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();
  const [{ data: docs }, { data: events }] = await Promise.all([
    supabase.from("verification_documents").select("id, doc_type, mime, size_bytes, uploaded_at, capture_method").eq("case_id", id).is("removed_at", null).order("uploaded_at"),
    supabase.from("verification_events").select("id, actor_id, event, created_at").eq("case_id", id).order("id"),
  ]);
  // The subject: an existing account, or an application with no account yet (service role; reviewer-only page).
  const service = createAdminClient();
  const { data: account } = c.profile_id
    ? await service.from("profiles").select("full_name, role, account_status, primary_email, email_verified_at").eq("id", c.profile_id).single()
    : { data: null };
  const { data: application } = c.access_request_id
    ? await service.from("access_requests").select("full_name, email, journey, company_name, website, primary_platform, channel_handle, status, email_verified_at").eq("id", c.access_request_id).single()
    : { data: null };
  const subject = account
    ? { full_name: account.full_name, line: `account ${account.account_status ?? "active"} · ${account.primary_email}` }
    : { full_name: application?.full_name ?? "—", line: `application (no account yet) · ${application?.email ?? ""}${application?.company_name ? ` · ${application.company_name}` : ""}` };
  const companies = c.kind === "representative"
    ? (await service.from("profiles").select("id, full_name").eq("role", "company").order("full_name").limit(200)).data?.filter((co) => co.id !== c.profile_id) ?? []
    : [];
  const awaitingActivation = c.status === "approved" && !c.profile_id && !!c.access_request_id;
  const names = await displayNames([c.reviewed_by, ...(events ?? []).map((e) => e.actor_id)]);
  const open = c.status === "submitted" || c.status === "under_review";
  const details = (c.details ?? {}) as Record<string, string>;

  // Duplicate-identity signals (0041), reviewer-only: other cases sharing a
  // keyed fingerprint with this one. No value is shown, only which signal
  // matched. This case's details-derived fingerprints are refreshed first
  // (covers cases saved before 0041); the ID number's exists only if the
  // applicant entered it after 0041, since its plaintext is never kept.
  await writeMatchKeys(c.id, c.kind, details);
  const signals = await duplicateMatches(c.id);
  const subjectEmail = account?.primary_email ?? application?.email ?? null;
  const { data: sameEmail } = subjectEmail
    ? await service.from("access_requests").select("id, status, created_at").ilike("email", subjectEmail).neq("id", c.access_request_id ?? "00000000-0000-0000-0000-000000000000").limit(10)
    : { data: [] };

  // Internal notes and enhanced-review flags (0040), read under RLS with the
  // reviewer's own session: the database returns them only to reviewers, and
  // never to the subject of the case.
  // Which flags apply (0041): this case's, the same email's, and those of any
  // case sharing a strong identity fingerprint, decided by the database.
  const { data: reviewState } = await service.rpc("verification_enhanced_review_state", { p_case: id });
  const flagIds = reviewState?.[0]?.flag_ids ?? [];
  const [{ data: internalNotes }, { data: flags }, { data: flagApprovals }] = await Promise.all([
    supabase.from("verification_notes").select("id, author_id, body, kind, created_at").eq("case_id", id).order("id"),
    flagIds.length
      ? supabase.from("verification_flags").select("id, case_id, reason, raised_by, raised_at").in("id", flagIds).order("raised_at")
      : supabase.from("verification_flags").select("id, case_id, reason, raised_by, raised_at").eq("case_id", id),
    supabase.from("verification_flag_approvals").select("id, flagged_by, approved_by, justification_note_id, approved_at").eq("case_id", id),
  ]);
  const noteNames = await displayNames([
    ...(internalNotes ?? []).map((n) => n.author_id),
    ...(flags ?? []).map((f) => f.raised_by),
    ...(flagApprovals ?? []).map((a) => a.approved_by),
  ]);
  const enhanced = (flags ?? []).length > 0;
  // The reviewer who raised an applicable flag may not approve (second-reviewer rule).
  const iFlagged = (flags ?? []).some((f) => f.raised_by === admin.id);
  const stillMissing = {
    fields: missingFields(c.kind, details),
    docs: missingDocuments(c.kind, (docs ?? []).map((d) => d.doc_type), { application: !!c.access_request_id && !c.profile_id }),
  };

  return (
    <>
      <Link href="/admin/verification" className="mb-3 inline-block text-xs text-fg-muted hover:text-fg"><T k="adminPages.verification.back" /></Link>
      <SectionHeader title={subject.full_name} description={<><T k={`adminPages.kind.${c.kind}`} /> · {subject.line}</>} action={<StatusBadge tone={VERIFICATION_TONE[c.status]}><T k={`adminPages.status.${c.status}`} /></StatusBadge>} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <GlassPanel className="p-5">
            <h2 className="mb-3 text-sm font-semibold text-fg"><T k="adminPages.verification.details" /></h2>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              {FIELDS[c.kind].map((f) => (
                <div key={f.key}>
                  <dt className="text-xs text-fg-muted">{f.key.replace(/_/g, " ")}</dt>
                  <dd dir="auto" className="[overflow-wrap:anywhere] text-fg">{details[f.key] || "—"}</dd>
                </div>
              ))}
            </dl>
            {c.info_request ? <p className="mt-3 text-xs text-warning"><T k="adminPages.verification.infoRequested" vars={{ text: c.info_request }} /></p> : null}
            {c.decision_reason ? <p className="mt-3 text-xs text-fg-muted"><T k="adminPages.verification.decisionNote" vars={{ text: c.decision_reason }} /></p> : null}
            {stillMissing.fields.length || stillMissing.docs.length ? (
              <p className="mt-3 text-xs text-warning"><T k="adminPages.verification.stillMissing" vars={{ list: [...stillMissing.fields, ...stillMissing.docs.map((set) => set.join(" / "))].map((x) => x.replace(/_/g, " ")).join(", ") }} /></p>
            ) : null}
          </GlassPanel>
          <GlassPanel className="space-y-2 p-5 text-sm">
            <h2 className="text-sm font-semibold text-fg"><T k="adminPages.verification.trust" /></h2>
            {application ? (
              <p className={application.email_verified_at ? "text-success" : "text-warning"}>
                {application.email_verified_at ? <T k="adminPages.verification.emailVerified" vars={{ date: utcStamp(application.email_verified_at) }} /> : <T k="adminPages.verification.emailNotVerified" />}
              </p>
            ) : account?.email_verified_at ? (
              <p className="text-success"><T k="adminPages.verification.emailVerified" vars={{ date: utcStamp(account.email_verified_at) }} /></p>
            ) : (
              <p className="text-warning"><T k="adminPages.verification.emailNotVerified" /></p>
            )}
            <p className="text-fg-secondary"><T k="adminPages.verification.whatsapp" /></p>
            {c.kind === "representative" ? (
              <p className="text-fg-secondary"><T k="adminPages.verification.companyTyped" vars={{ name: details.company_name || application?.company_name || "—" }} /></p>
            ) : null}
            {signals.length || (sameEmail ?? []).length ? (
              <div className="rounded-control border border-warning/40 bg-warning/10 p-3 text-xs text-fg">
                <p className="font-semibold"><T k="adminPages.verification.duplicates" /></p>
                <ul className="mt-1 list-disc space-y-1 ps-4">
                  {signals.map((d) => (
                    <li key={d.signal}>
                      <span className={d.strong ? "font-semibold" : ""}>Same {SIGNAL_LABEL[d.signal]}</span>{d.strong ? "" : " (weak: shared numbers are common)"} as:{" "}
                      {d.cases.map((o, i) => (
                        <span key={o.id}>
                          {i ? ", " : ""}
                          <Link className="underline" href={`/admin/verification/${o.id}`}>{o.kind.replace(/_/g, " ")} ({o.status.replace(/_/g, " ")})</Link>
                          {d.signal === "phone" && ((c.kind === "representative" && o.kind === "company_kyb") || (c.kind === "company_kyb" && o.kind === "representative")) ? " — expected if this person represents that company" : ""}
                        </span>
                      ))}
                    </li>
                  ))}
                  {(sameEmail ?? []).length ? <li>{(sameEmail ?? []).length} other application(s) from the same email address ({(sameEmail ?? []).map((a) => a.status).join(", ")}).</li> : null}
                </ul>
              </div>
            ) : (
              <p className="text-xs text-fg-muted">No other case shares a fingerprint with this one (phone{c.kind === "company_kyb" ? ", registration or tax number" : ", ID number" + (c.kind === "creator_kyc" ? ", name and date of birth" : "")}), and no other application uses this email.</p>
            )}
          </GlassPanel>
          {enhanced ? (
            <GlassPanel className="space-y-2 border-danger/40 bg-danger/5 p-5 text-sm">
              <h2 className="text-sm font-semibold text-fg"><T k="adminPages.verification.enhancedTitle" /></h2>
              <ul className="list-disc space-y-1 ps-4 text-fg-secondary">
                {(flags ?? []).map((f) => (
                  <li key={f.id}>
                    {f.reason.replace(/_/g, " ")} · {f.case_id === id ? <T k="adminPages.verification.thisCase" /> : <Link className="underline" href={`/admin/verification/${f.case_id}`}><T k="adminPages.verification.otherCase" /></Link>} · <T k="adminPages.verification.raisedBy" /> {f.raised_by ? noteNames.get(f.raised_by) ?? "—" : "—"} · {utcStamp(f.raised_at)}
                  </li>
                ))}
              </ul>
              <p className="text-xs text-fg-muted"><T k="adminPages.verification.flagNote" /></p>
              {(flagApprovals ?? []).map((a) => (
                <p key={a.id} className="text-xs text-fg-secondary"><T k="adminPages.verification.flagApproved" vars={{ name: noteNames.get(a.approved_by) ?? "—", date: utcStamp(a.approved_at), flaggers: a.flagged_by.map((u) => noteNames.get(u) ?? "—").join(", "), note: a.justification_note_id }} /></p>
              ))}
            </GlassPanel>
          ) : null}
          <GlassPanel className="overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-4">
              <h2 className="text-base font-semibold text-fg"><T k="adminPages.verification.notes" /></h2>
              <span className="rounded-chip border border-line px-2 py-0.5 text-xs text-fg-muted"><T k="adminPages.verification.reviewersOnly" /></span>
            </div>
            {(internalNotes ?? []).length ? (
              <ol className="divide-y divide-line text-sm">
                {(internalNotes ?? []).map((n) => (
                  <li key={n.id} className="space-y-1 px-5 py-3">
                    <p className="text-xs text-fg-muted">{n.author_id ? noteNames.get(n.author_id) ?? "—" : "—"} · {utcStamp(n.created_at)}{n.kind === "flag_reason" ? <> · <T k="adminPages.verification.enhanced" /></> : ""}</p>
                    <p dir="auto" className="whitespace-pre-wrap [overflow-wrap:anywhere] text-fg">{n.body}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="px-5 py-3 text-sm text-fg-muted"><T k="adminPages.verification.noNotes" /></p>
            )}
            <div className="space-y-4 border-t border-line px-5 py-4">
              <ConfirmActionForm action={addInternalNote} hidden={{ case_id: c.id }} trigger={{ labelKey: "adminVerification.addInternalNote" }} triggerClassName={`${btn} border border-line bg-surface-muted text-fg`} titleKey="adminVerification.addInternalNoteTitle" bodyKey="adminVerification.addInternalNoteBody" confirmKey="adminVerification.confirm" successKey="adminVerification.done" className="space-y-2">
                <TTextarea name="internal_note" required rows={2} maxLength={2000} phKey="adminPages.verification.notePlaceholder" className={field} />
              </ConfirmActionForm>
              <ConfirmActionForm action={flagForEnhancedReview} hidden={{ case_id: c.id }} trigger={{ labelKey: "adminVerification.flag" }} triggerClassName={`${btn} border border-danger/40 bg-danger/10 text-danger`} titleKey="adminVerification.flagTitle" bodyKey="adminVerification.flagBody" confirmKey="adminVerification.confirm" successKey="adminVerification.done" tone="danger" className="space-y-2">
                <label className="block text-xs text-fg-muted"><T k="adminPages.verification.reason" />
                  <select name="reason" required defaultValue="" className={`${field} mt-1`}>
                    <option value="" disabled className="bg-surface text-fg"><T k="adminPages.verification.choose" /></option>
                    <option value="suspected_fraud" className="bg-surface text-fg"><T k="adminPages.verification.fraud" /></option>
                    <option value="identity_forgery" className="bg-surface text-fg"><T k="adminPages.verification.forgery" /></option>
                    <option value="impersonation" className="bg-surface text-fg"><T k="adminPages.verification.impersonation" /></option>
                  </select>
                </label>
                <TTextarea name="internal_note" required rows={2} maxLength={2000} phKey="adminPages.verification.observedPlaceholder" className={field} />
              </ConfirmActionForm>
            </div>
          </GlassPanel>
          <GlassPanel className="overflow-hidden">
            <h2 className="border-b border-line px-5 py-4 text-base font-semibold text-fg"><T k="adminPages.verification.documents" vars={{ count: docs?.length ?? 0 }} /></h2>
            <ul className="divide-y divide-line">
              {(docs ?? []).map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                  <span className="text-fg">{d.doc_type.replace(/_/g, " ")} <span className="text-xs text-fg-muted">· {d.capture_method === "camera" ? "in-page camera capture" : "uploaded file"} · {d.mime} · {Math.ceil(d.size_bytes / 1024)} KB · {utcStamp(d.uploaded_at)}</span></span>
                  <AdminDocButton documentId={d.id} />
                </li>
              ))}
            </ul>
          </GlassPanel>
          <GlassPanel className="overflow-hidden">
            <h2 className="border-b border-line px-5 py-4 text-base font-semibold text-fg"><T k="adminPages.verification.history" /></h2>
            <ol className="divide-y divide-line text-sm">
              {(events ?? []).map((e) => (
                <li key={e.id} className="flex justify-between gap-2 px-5 py-2">
                  <span className="text-fg">{e.event.replace(/_/g, " ")} <span className="text-fg-muted">· {e.actor_id ? names.get(e.actor_id) ?? "—" : "system"}</span></span>
                  <span className="text-xs text-fg-muted">{utcStamp(e.created_at)}</span>
                </li>
              ))}
            </ol>
          </GlassPanel>
        </div>
        <GlassPanel className="h-fit space-y-4 p-5">
          <h2 className="text-base font-semibold text-fg"><T k="adminPages.verification.decision" /></h2>
          {!open ? <p className="text-sm text-fg-muted"><T k="adminPages.verification.notWaiting" /></p> : null}
          {c.status === "approved" && c.profile_id ? (() => {
            const phone = whatsappDigits(details.phone ?? details.contact_phone);
            const text = approvedWhatsAppText(`${siteUrl().replace(/\/+$/, "")}/login`);
            return (
              <div className="space-y-2 rounded-control border border-success/30 bg-success/10 p-3 text-xs text-fg">
                <p><T k="adminPages.verification.approvedActive" /></p>
                {phone ? (
                  <a href={`https://wa.me/${phone}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className="inline-flex w-full items-center justify-center rounded-control bg-[#25D366] px-3 py-2 text-xs font-semibold text-ink hover:brightness-95 focus-visible:focus-ring">
                    <T k="adminPages.verification.tellWhatsapp" />
                  </a>
                ) : (
                  <p className="text-fg-muted"><T k="adminPages.verification.noWhatsapp" /></p>
                )}
              </div>
            );
          })() : null}
          {awaitingActivation ? (
            <div className="space-y-2 rounded-control border border-info/30 bg-info/10 p-3 text-xs text-fg">
              <p><T k="adminPages.verification.approvedLink" /></p>
              <WhatsAppActivationButton caseId={c.id} hasPhone={!!whatsappDigits(details.phone ?? details.contact_phone)} />
              <ConfirmActionForm action={resendActivation} hidden={{ case_id: c.id }} trigger={{ labelKey: "adminVerification.resendActivation" }} triggerClassName={`${btn} border border-line bg-surface-muted text-fg`} titleKey="adminVerification.resendTitle" bodyKey="adminVerification.resendBody" confirmKey="adminVerification.confirm" successKey="adminVerification.done" />
            </div>
          ) : null}
          {c.status === "submitted" ? (
            <ConfirmActionForm action={reviewVerification} hidden={{ case_id: c.id, action: "start_review" }} trigger={{ labelKey: "adminVerification.startReview" }} triggerClassName={`${btn} border border-line bg-surface-muted text-fg`} titleKey="adminVerification.startReviewTitle" bodyKey="adminVerification.startReviewBody" confirmKey="adminVerification.confirm" />
          ) : null}
          {open ? (
            <>
              {iFlagged ? (
                <p className="rounded-control border border-danger/30 bg-danger/5 p-3 text-xs text-fg"><T k="adminPages.verification.raisedYours" /></p>
              ) : (
              <ConfirmActionForm action={reviewVerification} hidden={{ case_id: c.id, action: "approve" }} trigger={{ labelKey: "adminVerification.approve" }} triggerClassName={`${btn} bg-brand-green text-ink`} titleKey="adminVerification.approveTitle" bodyKey="adminVerification.approveBody" confirmKey="adminVerification.confirm" successKey="adminVerification.done" className="space-y-2">
                {c.kind === "representative" ? (
                  <label className="block text-xs text-fg-muted"><T k="adminPages.verification.companyRepresents" />
                    <select name="company_id" required className={`${field} mt-1`} defaultValue="">
                      <option value="" disabled className="bg-surface text-fg"><T k="adminPages.verification.chooseCompany" /></option>
                      {companies.map((co) => <option key={co.id} value={co.id} className="bg-surface text-fg">{co.full_name}</option>)}
                    </select>
                  </label>
                ) : null}
                <TTextarea name="note" rows={2} maxLength={1000} phKey="adminPages.verification.approveNote" className={field} />
                <TTextarea name="internal_note" rows={2} maxLength={2000} required={enhanced} phKey={enhanced ? "adminPages.verification.justification" : "adminPages.verification.internalOptional"} className={field} />
              </ConfirmActionForm>
              )}
              <ConfirmActionForm action={reviewVerification} hidden={{ case_id: c.id, action: "request_info" }} trigger={{ labelKey: "adminVerification.requestInfo" }} triggerClassName={`${btn} border border-warning/40 bg-warning/10 text-warning`} titleKey="adminVerification.requestInfoTitle" bodyKey="adminVerification.requestInfoBody" confirmKey="adminVerification.confirm" successKey="adminVerification.done" className="space-y-2">
                <TTextarea name="note" required rows={2} maxLength={1000} phKey="adminPages.verification.needInfoNote" className={field} />
                <TTextarea name="internal_note" rows={2} maxLength={2000} phKey="adminPages.verification.internalOptional" className={field} />
              </ConfirmActionForm>
              <ConfirmActionForm action={reviewVerification} hidden={{ case_id: c.id, action: "reject" }} trigger={{ labelKey: "adminVerification.reject" }} triggerClassName={`${btn} border border-danger/40 bg-danger/10 text-danger`} titleKey="adminVerification.rejectTitle" bodyKey="adminVerification.rejectBody" confirmKey="adminVerification.confirm" successKey="adminVerification.done" tone="danger" className="space-y-2">
                <TTextarea name="note" required rows={2} maxLength={1000} phKey="adminPages.verification.rejectNote" className={field} />
                <TTextarea name="internal_note" rows={2} maxLength={2000} phKey="adminPages.verification.internalOptional" className={field} />
              </ConfirmActionForm>
            </>
          ) : null}
          <p className="text-xs leading-relaxed text-fg-muted"><T k="adminPages.verification.manualReview" /></p>
          {c.reviewed_at ? <p className="text-xs text-fg-muted"><T k="adminPages.verification.reviewedBy" vars={{ date: utcStamp(c.reviewed_at), name: c.reviewed_by ? names.get(c.reviewed_by) ?? "—" : "—" }} /></p> : null}
        </GlassPanel>
      </div>
    </>
  );
}
