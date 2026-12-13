import type { Metadata } from "next";
import { VerificationView } from "@/components/verification/VerificationView";
import { GApplicantHelp } from "@/components/g/GApplicantHelp";
import { requireAnyStatusProfile } from "@/lib/auth";
import { kindsForRole, prefill } from "@/lib/verification/rules";
import { ownVerification } from "@/lib/verification/server";
import { platformProof } from "@/lib/verification/platform-proof";
import { connectNotice, type ConnectStepData } from "@/lib/verification/connect-step";

export const metadata: Metadata = { title: "Verification" };

type Search = { step?: string; oauth_connected?: string; oauth_error?: string; account_connected?: string; connect_error?: string };

/** The applicant's own verification cases (RLS), for any account status. */
export default async function VerificationPage({ searchParams }: { searchParams: Promise<Search> }) {
  const profile = await requireAnyStatusProfile();
  const kinds = kindsForRole(profile.role);
  const { cases, documents, events } = await ownVerification(profile.id);
  const pending = (profile.account_status ?? "active") !== "active";
  // A creator still applying connects a platform first (2026-12-13).
  const query = await searchParams;
  let connect: ConnectStepData | undefined;
  if (pending && profile.role === "creator") {
    const proof = await platformProof(profile.id);
    connect = { ...proof, notice: connectNotice(query) };
  }
  // Back from a platform's sign-in: reopen the connect step to show the result.
  const initialStep = typeof query.step === "string" ? query.step : connect?.notice ? "connect" : undefined;
  // A connected channel pre-fills the main platform and handle (still editable).
  const first = connect?.options.find((o) => o.connected);
  const known = first ? { ...profile, primary_platform: first.platform, channel_handle: first.handle } : profile;
  return (
    <>
    <VerificationView
      accountStatus={profile.account_status ?? "active"}
      kinds={kinds}
      cases={cases.map((c) => ({ ...c, prefill: prefill(c.kind, c.details ?? {}, known) }))}
      documents={documents.map((d) => ({ id: d.id, case_id: d.case_id, doc_type: d.doc_type, size_bytes: d.size_bytes, uploaded_at: d.uploaded_at }))}
      email={profile.primary_email}
      emailVerified={Boolean(profile.email_verified_at)}
      events={events.map((e) => ({ id: e.id, case_id: e.case_id, event: e.event, created_at: e.created_at }))}
      connect={connect}
      initialStep={initialStep}
    />
    {/* G for accounts awaiting verification (Phase 1E); active accounts have the full assistant. */}
    {pending ? <GApplicantHelp /> : null}
    </>
  );
}
