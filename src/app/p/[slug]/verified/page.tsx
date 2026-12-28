import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ThemedLogo } from "@/components/brand/ThemedLogo";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { T } from "@/components/ui/T";
import { VerifiedBadge } from "@/components/verified/VerifiedBadge";
import { getRequestLocale } from "@/lib/i18n/request-locale";
import { PLATFORM_LABELS } from "@/lib/media-kit/platforms";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import { loadVerifiedBySlug } from "@/lib/verified/server";

/**
 * The public "Verified by Green Light" page, /p/<slug>/verified (v0.1.1).
 * What a creator puts in their bio and what a company opens to check the
 * badge. Public through the /p prefix (session.ts PUBLIC_PATHS), and worked
 * out fresh on every visit, so a badge that lapsed says so here at once.
 *
 * It shows the review date, platform names and sync dates, and nothing else:
 * no document, case detail, reviewer or figure (lib/verified/server.ts).
 */
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const found = isSupabaseConfigured() ? await loadVerifiedBySlug(slug) : null;
  return {
    title: found ? `${found.fullName} — Verified by Green Light` : "Verified by Green Light",
    robots: { index: false, follow: false },
  };
}

export default async function VerifiedPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isSupabaseConfigured()) notFound();
  const found = await loadVerifiedBySlug(slug);
  if (!found) notFound();

  const locale = await getRequestLocale();
  const tag = locale === "ar" ? "ar-EG" : "en-GB";
  const date = (iso: string) => new Date(iso).toLocaleDateString(tag, { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Cairo" });
  const { status, fullName } = found;
  const newest = status.connections[0]?.syncedAt ?? null;
  const platforms = status.connections.map((c) => PLATFORM_LABELS[c.platform]).join(locale === "ar" ? " و" : ", ");

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-center justify-center px-4 py-12">
      <ThemedLogo size={40} />

      <GlassPanel className="mt-8 w-full p-8 text-center">
        <div className="mx-auto h-20 w-20 overflow-hidden rounded-full border border-fg/10 bg-fg/5">
          {found.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- arbitrary external URL, as on /p/<slug>.
            <img src={found.avatarUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-2xl font-semibold text-fg-muted">
              {fullName.charAt(0).toUpperCase()}
            </div>
          )}
        </div>

        {status.verified ? (
          <div className="mt-4 flex justify-center">
            <VerifiedBadge />
          </div>
        ) : null}

        <h1 className="mt-4 text-xl font-semibold text-fg">
          <T k={status.verified ? "verified.page.titleOk" : "verified.page.titleNo"} vars={{ name: fullName }} />
        </h1>
        <p className="mt-1 text-xs text-fg-muted">
          <T k="verified.page.checkedNow" vars={{ date: date(new Date().toISOString()) }} />
        </p>

        <div className="mt-6 space-y-3 text-start text-sm leading-relaxed text-fg-secondary">
          {status.verified && status.identityReviewedAt && newest ? (
            <>
              <h2 className="text-base font-semibold text-fg"><T k="verified.page.whatWeChecked" /></h2>
              <p>✓ <T k="verified.page.identity" vars={{ name: fullName, date: date(status.identityReviewedAt) }} /></p>
              <p>✓ <T k="verified.page.platforms" vars={{ platforms, date: date(newest) }} /></p>
            </>
          ) : (
            <p><T k="verified.page.notVerifiedBody" /></p>
          )}
          <h2 className="pt-2 text-base font-semibold text-fg"><T k="verified.page.notChecked" /></h2>
          <p><T k="verified.page.notCheckedBody" /></p>
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm">
          <Link href={`/p/${found.slug}`} className="text-accent underline underline-offset-4"><T k="verified.page.profile" /></Link>
          <Link href="/" className="text-fg-muted underline underline-offset-4"><T k="verified.page.about" /></Link>
        </div>
      </GlassPanel>
    </div>
  );
}
