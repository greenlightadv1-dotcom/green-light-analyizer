import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { ThemedLogo } from "@/components/brand/ThemedLogo";
import { TimezoneCookie } from "@/components/billing/TimezoneCookie";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { requireAnyStatusProfile } from "@/lib/auth";
import { assessRegion } from "@/lib/billing/pricing";
import { paidToolOf } from "@/lib/billing/free-tier";
import { isCreatorLocked } from "@/lib/subscription";
import { SubscribeBody } from "./SubscribeBody";

export const metadata: Metadata = { title: "Activate your subscription" };
export const dynamic = "force-dynamic";

/**
 * Where a creator without an active subscription lands when they open one of
 * the daily content tools (requireToolUnlocked in lib/auth.ts). Since
 * 2027-01-02 the rest of the product is free, so this page names the tool,
 * lists what the subscription adds and what stays free, and leads back to the
 * dashboard. Outside the (app) group on purpose, as before (no loop).
 * Anyone who is not locked goes on to the tool they asked for, or the
 * dashboard.
 */
export default async function SubscribePage({ searchParams }: { searchParams: Promise<{ tool?: string }> }) {
  const profile = await requireAnyStatusProfile();
  const tool = paidToolOf(String((await searchParams).tool ?? ""));
  if (!isCreatorLocked(profile)) redirect(tool ?? "/dashboard");
  const [h, c] = await Promise.all([headers(), cookies()]);
  const zone = c.get("gl_tz")?.value ?? null;
  const region = assessRegion(h.get("x-vercel-ip-country"), zone ? decodeURIComponent(zone) : null);
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <TimezoneCookie current={zone ? decodeURIComponent(zone) : null} />
      <div className="w-full max-w-lg">
        <div className="mb-8 flex justify-center">
          <ThemedLogo size={48} />
        </div>
        <GlassPanel className="p-7 sm:p-8">
          <SubscribeBody
            tool={tool}
            priceUsd={region.priceUsd}
            endedAt={profile.subscription_expires_at ?? null}
            active={profile.account_status === "active" || !profile.account_status}
          />
        </GlassPanel>
      </div>
    </main>
  );
}
