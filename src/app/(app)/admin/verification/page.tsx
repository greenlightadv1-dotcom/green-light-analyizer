import type { Metadata } from "next";
import Link from "next/link";
import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireReviewer } from "@/lib/verification/reviewer";
import { displayNames } from "@/lib/collab/queries";
import { utcStamp } from "@/lib/ui/format";
import { VERIFICATION_TONE } from "@/lib/verification/display";
import { T } from "@/components/ui/T";

export const metadata: Metadata = { title: "Verification queue" };


/**
 * Queue of verification cases, oldest submission first. Only a verification
 * reviewer sees it: RLS returns nothing to any other admin.
 */
export default async function AdminVerificationPage() {
  const { reviewer } = await requireReviewer();
  if (!reviewer) {
    return (
      <>
        <SectionHeader title={<T k="adminPages.verification.title" />} description={<T k="adminPages.verification.reviewerOnly" />} />
        <GlassPanel className="p-5 text-sm text-fg-muted"><T k="adminPages.verification.notReviewer" /></GlassPanel>
      </>
    );
  }
  const supabase = await createClient();
  const { data: cases, error } = await supabase
    .from("verification_cases")
    .select("id, profile_id, access_request_id, kind, status, submitted_at, updated_at")
    .order("submitted_at", { ascending: true, nullsFirst: false })
    .limit(200);
  const names = await displayNames((cases ?? []).map((c) => c.profile_id).filter((x): x is string => !!x));
  const reqIds = (cases ?? []).map((c) => c.access_request_id).filter((x): x is string => !!x);
  const { data: reqs } = reqIds.length ? await createAdminClient().from("access_requests").select("id, full_name, email").in("id", reqIds) : { data: [] };
  const who = (c: { profile_id: string | null; access_request_id: string | null }) =>
    c.profile_id ? names.get(c.profile_id) ?? "—" : <>{reqs?.find((r) => r.id === c.access_request_id)?.full_name ?? "—"} <T k="adminPages.verification.application" /></>;
  // Enhanced review (0040): read under RLS, reviewers only.
  // A later case from a flagged person (same email) is marked too.
  const { data: flagRows } = await supabase.from("verification_flags").select("case_id, subject_email");
  const flaggedEmails = new Set((flagRows ?? []).map((f) => f.subject_email));
  const profileIds = (cases ?? []).map((c) => c.profile_id).filter((x): x is string => !!x);
  const { data: emails } = profileIds.length && flaggedEmails.size ? await createAdminClient().from("profiles").select("id, primary_email").in("id", profileIds) : { data: [] };
  const emailOf = (c: { profile_id: string | null; access_request_id: string | null }) =>
    (reqs?.find((r) => r.id === c.access_request_id)?.email ?? emails?.find((p) => p.id === c.profile_id)?.primary_email ?? "").toLowerCase();
  const flagged = new Set((cases ?? []).filter((c) => (flagRows ?? []).some((f) => f.case_id === c.id) || flaggedEmails.has(emailOf(c))).map((c) => c.id));
  const open = (cases ?? []).filter((c) => c.status === "submitted" || c.status === "under_review");
  const rest = (cases ?? []).filter((c) => !open.includes(c));
  const row = (c: NonNullable<typeof cases>[number]) => (
    <li key={c.id}>
      <Link href={`/admin/verification/${c.id}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm hover:bg-surface-hover focus-visible:focus-ring">
        <span>
          <span className="font-medium text-fg">{who(c)}</span>
          <span className="text-fg-muted"> · <T k={`adminPages.kind.${c.kind}`} /> · {c.submitted_at ? <T k="adminPages.verification.submittedAt" vars={{ date: utcStamp(c.submitted_at) }} /> : <T k="adminPages.verification.notSubmitted" />}</span>
          {flagged.has(c.id) ? <span className="ms-2 rounded-chip border border-danger/40 bg-danger/10 px-2 py-0.5 text-xs text-danger"><T k="adminPages.verification.enhanced" /></span> : null}
        </span>
        <StatusBadge tone={VERIFICATION_TONE[c.status]}><T k={`adminPages.status.${c.status}`} /></StatusBadge>
      </Link>
    </li>
  );
  return (
    <>
      <SectionHeader
        title={<T k="adminPages.verification.title" />}
        description={<T k="adminPages.verification.description" />}
      />
      {error ? <GlassPanel className="mb-4 p-5 text-sm text-fg-muted"><T k="adminPages.verification.unavailable" /></GlassPanel> : null}
      <GlassPanel className="mb-4 overflow-hidden">
        <h2 className="border-b border-line px-5 py-4 text-base font-semibold text-fg">Waiting for review ({open.length})</h2>
        {open.length ? <ul className="divide-y divide-line">{open.map(row)}</ul> : <p className="px-5 py-4 text-sm text-fg-muted"><T k="adminPages.verification.nothing" /></p>}
      </GlassPanel>
      {rest.length ? (
        <GlassPanel className="overflow-hidden">
          <h2 className="border-b border-line px-5 py-4 text-base font-semibold text-fg">Other cases ({rest.length})</h2>
          <ul className="divide-y divide-line">{rest.map(row)}</ul>
        </GlassPanel>
      ) : null}
    </>
  );
}
