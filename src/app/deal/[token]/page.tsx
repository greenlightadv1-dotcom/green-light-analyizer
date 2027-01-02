import type { Metadata } from "next";
import Link from "next/link";
import { ThemedLogo } from "@/components/brand/ThemedLogo";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { T } from "@/components/ui/T";
import { BTN_PRIMARY, BTN_QUIET } from "@/components/wallet/classes";
import { TYPE_LABEL_KEY } from "@/lib/collab/display";
import { canClaim, type ClaimVerdict } from "@/lib/deals/deal-link";
import { checkDealLink } from "@/lib/deals/deal-link-server";
import { COMPANY_COMMISSION, CREATOR_COMMISSION, PLATFORM_FEE } from "@/lib/plans";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import { ClaimButton } from "./ClaimButton";

export const metadata: Metadata = { title: "Finish this deal on Green Light", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * "Complete the deal" (owner decision, 2027-01-02; lib/deals/deal-link.ts).
 * The page a company opens from the link in a creator's reply: the deal
 * already filled in (creator, what was asked, the amount), why finishing it
 * on Green Light helps the company, and the fee. A signed-in company whose
 * email matches the address the offer came from opens the room in its own
 * account with one press; anyone else is told how to get there.
 *
 * Public (no sign-in needed to read it). It shows the creator's display name
 * and what the company itself sent, nothing else: never the creator's email,
 * the price recommendation or the risk rating.
 */
export default async function DealLinkPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const check = checkDealLink(token);
  if (!check.ok) return <Shell><Message k={check.reason === "expired" ? "dealLink.expired" : "dealLink.invalid"} /></Shell>;
  if (!isSupabaseConfigured()) return <Shell><Message k="dealLink.unavailable" /></Shell>;

  const admin = createAdminClient();
  const { data: room } = await admin
    .from("deal_chats")
    .select("id, creator_id, company_id, sender_email, deal_status, offered_amount, sponsorship_type")
    .eq("id", check.chatId)
    .maybeSingle();
  if (!room?.creator_id) return <Shell><Message k="dealLink.unavailable" /></Shell>;
  const { data: creator } = await admin.from("profiles").select("full_name, banned_at").eq("id", room.creator_id).maybeSingle();
  if (!creator || creator.banned_at) return <Shell><Message k="dealLink.unavailable" /></Shell>;
  const creatorName = creator.full_name?.trim() || "Green Light creator";

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  let verdict: ClaimVerdict | "signed_out" = "signed_out";
  if (auth.user) {
    const { data: me } = await admin.from("profiles").select("role, account_status, banned_at, primary_email").eq("id", auth.user.id).maybeSingle();
    verdict = me ? canClaim(room, me) : "not_company";
  } else if (room.company_id) {
    verdict = "taken";
  } else if (room.deal_status === "paid") {
    verdict = "closed";
  }

  const next = encodeURIComponent(`/deal/${token}`);
  const amount = room.offered_amount ? `$${Number(room.offered_amount).toLocaleString("en-US")}` : null;
  const fees = { platformFee: PLATFORM_FEE, companyFee: COMPANY_COMMISSION, creatorFee: CREATOR_COMMISSION };

  return (
    <Shell>
      <p className="text-xs font-semibold uppercase tracking-wider text-accent"><T k="dealLink.eyebrow" /></p>
      <h1 className="mt-2 text-2xl font-bold text-fg"><T k="dealLink.title" vars={{ creator: creatorName }} /></h1>
      <p className="mt-3 text-sm leading-relaxed text-fg-muted"><T k="dealLink.lead" vars={{ creator: creatorName }} /></p>

      <dl className="mt-5 grid gap-3 rounded-control border border-line p-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-fg-muted"><T k="dealLink.asked" /></dt>
          <dd className="mt-1 font-medium text-fg">{room.sponsorship_type ? <T k={TYPE_LABEL_KEY[room.sponsorship_type]} /> : <T k="dealLink.notSet" />}</dd>
        </div>
        <div>
          <dt className="text-xs text-fg-muted"><T k="dealLink.amount" /></dt>
          <dd className="mt-1 font-medium text-fg">{amount ?? <T k="dealLink.notSet" />}</dd>
        </div>
      </dl>

      <h2 className="mt-6 text-sm font-semibold text-fg"><T k="dealLink.whyTitle" /></h2>
      <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-fg-muted">
        {["why1", "why2", "why3"].map((k) => (
          <li key={k} className="flex gap-2">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-green" aria-hidden />
            <span><T k={`dealLink.${k}`} /></span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs leading-relaxed text-fg-muted"><T k="dealLink.feeNote" vars={fees} /></p>

      {verdict === "ok" ? <ClaimButton token={token} /> : null}

      {verdict === "signed_out" ? (
        <div className="mt-6">
          <div className="flex flex-wrap gap-2">
            <Link href={`/login?next=${next}`} className={BTN_PRIMARY}><T k="dealLink.signIn" /></Link>
            <Link href="/get-started/company" className={BTN_QUIET}><T k="dealLink.register" /></Link>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-fg-muted"><T k="dealLink.registerNote" /></p>
        </div>
      ) : null}

      {verdict !== "ok" && verdict !== "signed_out" ? (
        <p role="status" className="mt-6 rounded-control bg-fg/5 p-3 text-sm text-fg"><T k={`dealLink.verdict.${verdict}`} /></p>
      ) : null}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg">
        <div className="mb-8 flex justify-center">
          <Link href="/" aria-label="Green Light"><ThemedLogo size={48} /></Link>
        </div>
        <GlassPanel className="p-7 sm:p-8">{children}</GlassPanel>
      </div>
    </main>
  );
}

function Message({ k }: { k: string }) {
  return <p className="text-sm leading-relaxed text-fg"><T k={k} /></p>;
}
