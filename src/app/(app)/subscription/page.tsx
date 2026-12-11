import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { SubscriptionView } from "@/components/billing/SubscriptionView";
import { TimezoneCookie } from "@/components/billing/TimezoneCookie";
import { requireCreatorFeatures } from "@/lib/auth";
import { assessRegion } from "@/lib/billing/pricing";

export const metadata: Metadata = { title: "Subscription" };

export default async function SubscriptionPage() {
  const profile = await requireCreatorFeatures();
  const [h, c] = await Promise.all([headers(), cookies()]);
  // Set by Vercel's edge from the connection's IP. Absent in local dev.
  const ip = h.get("x-vercel-ip-country");
  const zone = c.get("gl_tz")?.value ?? null;
  const a = assessRegion(ip, zone ? decodeURIComponent(zone) : null);

  return (
    <>
      <TimezoneCookie current={zone ? decodeURIComponent(zone) : null} />
      <SubscriptionView
        region={a.region}
        priceUsd={a.priceUsd}
        suspectedVpn={a.suspectedVpn}
        ipCountry={a.ipCountry}
        zoneCountry={a.zoneCountry}
        activeUntil={profile.subscription_expires_at ?? null}
      />
    </>
  );
}
