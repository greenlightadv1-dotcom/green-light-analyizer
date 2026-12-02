import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ThemedLogo } from "@/components/brand/ThemedLogo";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { requireAnyStatusProfile } from "@/lib/auth";
import { isCreatorLocked } from "@/lib/subscription";
import { SubscribeBody } from "./SubscribeBody";

export const metadata: Metadata = { title: "Activate your subscription" };
export const dynamic = "force-dynamic";

/**
 * Where a creator with no active subscription lands (owner decision,
 * 2026-12-02). Outside the (app) group on purpose: that layout's
 * requireProfile() is what redirects here, so rendering inside it would loop.
 * Anyone who is not locked is sent on to the dashboard.
 */
export default async function SubscribePage() {
  const profile = await requireAnyStatusProfile();
  if (!isCreatorLocked(profile)) redirect("/dashboard");
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <ThemedLogo size={48} />
        </div>
        <GlassPanel className="p-7 sm:p-8">
          <SubscribeBody endedAt={profile.subscription_expires_at ?? null} />
        </GlassPanel>
      </div>
    </main>
  );
}
