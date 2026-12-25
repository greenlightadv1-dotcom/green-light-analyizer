import type { Metadata } from "next";
import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { T } from "@/components/ui/T";
import { InvitePreview } from "@/components/admin-replies/InvitePreview";
import { requireRole } from "@/lib/auth";
import { deliveryTone, type Tone } from "@/lib/invites/replies";
import { loadInviteTracking, type TrackedInvite, type TrackedReply } from "@/lib/invites/tracking";
import { utcStamp } from "@/lib/ui/format";

export const metadata: Metadata = { title: "Reply tracking" };
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const pill = "inline-flex items-center rounded-chip border px-2 py-0.5 text-xs";
const toneClass: Record<Tone, string> = {
  good: "border-success/40 text-success",
  warn: "border-warning/40 text-warning",
  bad: "border-danger/40 text-danger",
  neutral: "border-line text-fg-muted",
};

/**
 * Reply tracking (owner request, 2026-12-25): every email invite sent from
 * the Invite button, how it looked, whether it arrived, and what came back.
 * Admin only (requireRole, server-side). Read-only: nothing is sent or
 * changed. Reply text is shown as plain text, so nothing in a reply can run,
 * load an image or open a link.
 */
export default async function AdminRepliesPage() {
  await requireRole("admin");
  const data = await loadInviteTracking();

  return (
    <>
      <SectionHeader title={<T k="inviteReplies.title" />} description={<T k="inviteReplies.description" />} />
      {data.state === "db_missing" ? (
        <GlassPanel className="p-5 text-sm text-fg-muted"><T k="inviteReplies.dbMissing" /></GlassPanel>
      ) : (
        <Body data={data} />
      )}
    </>
  );
}

function Body({ data }: { data: Extract<Awaited<ReturnType<typeof loadInviteTracking>>, { state: "ok" }> }) {
  const { invites } = data;
  const delivered = invites.filter((i) => deliveryTone(i.event) === "good").length;
  const replied = invites.filter((i) => i.replies.some((r) => !r.automatic)).length;
  const stats: { k: string; v: number }[] = [
    { k: "inviteReplies.stats.sent", v: invites.length },
    { k: "inviteReplies.stats.delivered", v: delivered },
    { k: "inviteReplies.stats.replied", v: replied },
    { k: "inviteReplies.stats.optedOut", v: data.optOutsTotal },
  ];
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <GlassPanel key={s.k} className="p-4">
            <p className="text-xs text-fg-muted"><T k={s.k} /></p>
            <p className="mt-1 text-2xl font-semibold text-fg tabular-nums">{s.v}</p>
          </GlassPanel>
        ))}
      </div>

      {data.resendProblem ? (
        <GlassPanel className="mb-4 p-4 text-sm text-warning"><T k={`inviteReplies.resend.${data.resendProblem}`} /></GlassPanel>
      ) : null}
      {data.repliesPartial ? (
        <GlassPanel className="mb-4 p-4 text-sm text-fg-muted"><T k="inviteReplies.partial" /></GlassPanel>
      ) : null}

      <GlassPanel className="mb-4 p-4 text-xs leading-relaxed text-fg-muted">
        <p><T k="inviteReplies.howMatched" /></p>
        <p className="mt-1"><T k="inviteReplies.kept" /></p>
        <p className="mt-1"><T k="inviteReplies.whatsapp" /></p>
      </GlassPanel>

      {invites.length ? (
        <ul className="space-y-3">
          {invites.map((inv) => (
            <li key={inv.id}><InviteCard inv={inv} /></li>
          ))}
        </ul>
      ) : (
        <GlassPanel className="p-5 text-sm text-fg-muted"><T k="inviteReplies.empty" /></GlassPanel>
      )}
      {data.truncated ? <p className="mt-3 text-xs text-fg-muted"><T k="inviteReplies.truncated" /></p> : null}
    </>
  );
}

function InviteCard({ inv }: { inv: TrackedInvite }) {
  const tone = deliveryTone(inv.event);
  return (
    <GlassPanel className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`${pill} border-line text-fg`}><T k={`inviteReplies.kind.${inv.kind}`} /></span>
        <span className={`${pill} border-line text-fg-muted`}><T k="inviteReplies.channelEmail" /> · {inv.language === "ar" ? "العربية" : "English"}</span>
        {inv.keptByResend ? (
          <span className={`${pill} ${toneClass[tone]}`}>
            {inv.event ? <T k={`inviteReplies.event.${inv.event}`} /> : <T k="inviteReplies.event.unknown" vars={{ event: inv.rawEvent ?? "—" }} />}
          </span>
        ) : null}
        {inv.optedOutAt ? (
          <span className={`${pill} ${toneClass.bad}`}><T k="inviteReplies.optedOut" vars={{ date: utcStamp(inv.optedOutAt) }} /></span>
        ) : null}
        {inv.replies.length ? (
          <span className={`${pill} ${toneClass.good}`}><T k="inviteReplies.replyCount" vars={{ count: inv.replies.length }} /></span>
        ) : null}
      </div>

      <dl className="mt-3 grid gap-1 text-sm">
        <div className="flex min-w-0 flex-wrap gap-x-2">
          <dt className="text-fg-muted"><T k="inviteReplies.to" /></dt>
          <dd className="min-w-0 break-all font-medium text-fg" dir="ltr">
            {inv.recipient ?? <span className="font-normal text-fg-muted"><T k="inviteReplies.notKept" /></span>}
          </dd>
        </div>
        {inv.subject ? (
          <div className="flex min-w-0 flex-wrap gap-x-2">
            <dt className="text-fg-muted"><T k="inviteReplies.subject" /></dt>
            <dd className="min-w-0 break-words text-fg" dir="auto">{inv.subject}</dd>
          </div>
        ) : null}
        <div className="flex min-w-0 flex-wrap gap-x-2 text-xs text-fg-muted">
          <dt><T k="inviteReplies.sent" /></dt>
          <dd>
            {utcStamp(inv.sentAt)}
            {inv.senderName ? <> · <T k="inviteReplies.by" vars={{ name: inv.senderName }} /></> : null}
            {inv.from ? <> · <span dir="ltr">{inv.from}</span></> : null}
          </dd>
        </div>
      </dl>

      {inv.keptByResend ? <InvitePreview inviteId={inv.id} /> : null}

      <div className="mt-4 border-t border-line pt-3">
        {inv.replies.length ? (
          <ul className="space-y-3">
            {inv.replies.map((r) => (
              <li key={r.id}><Reply r={r} /></li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-fg-muted"><T k="inviteReplies.noReply" /></p>
        )}
      </div>
    </GlassPanel>
  );
}

function Reply({ r }: { r: TrackedReply }) {
  return (
    <div className="rounded-control border border-line bg-surface-muted p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
        <span className="break-all font-medium text-fg" dir="ltr">{r.from}</span>
        <span>{utcStamp(r.receivedAt)}</span>
        <span className={`${pill} ${r.inThread ? toneClass.good : toneClass.neutral}`}>
          <T k={r.inThread ? "inviteReplies.inThread" : "inviteReplies.sameAddress"} />
        </span>
        {r.automatic ? <span className={`${pill} ${toneClass.warn}`}><T k="inviteReplies.automatic" /></span> : null}
        {r.attachments ? <span className={`${pill} ${toneClass.neutral}`}><T k="inviteReplies.attachments" vars={{ count: r.attachments }} /></span> : null}
      </div>
      {r.subject ? <p className="mt-2 break-words text-sm font-medium text-fg" dir="auto">{r.subject}</p> : null}
      {r.loaded ? (
        <>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-fg" dir="auto">{r.fresh}</p>
          {r.quoted ? (
            <details className="mt-2">
              <summary className="cursor-pointer text-xs text-fg-muted"><T k="inviteReplies.showQuoted" /></summary>
              <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-relaxed text-fg-muted" dir="auto">{r.quoted}</p>
            </details>
          ) : null}
        </>
      ) : (
        <p className="mt-2 text-xs text-fg-muted"><T k="inviteReplies.notLoaded" /></p>
      )}
    </div>
  );
}
