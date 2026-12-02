import type { Metadata } from "next";
import { ThemedLogo } from "@/components/brand/ThemedLogo";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { DISCORD_INVITE_URL } from "@/lib/constants/contact";
import { T } from "@/components/ui/T";

export const metadata: Metadata = { title: "Account suspended" };

/**
 * Terminal state for a banned account (§6, §12).
 *
 * Outside the (app) route group on purpose: that group's layout calls
 * requireProfile(), which is what redirects here, so rendering inside it would
 * loop. Deliberately gives no detail about what matched — a precise
 * explanation is a map for the next attempt.
 */
export default function SuspendedPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <ThemedLogo size={48} />
        </div>

        <GlassPanel className="p-7 sm:p-8">
          <h1 className="text-2xl font-bold text-fg sm:text-3xl">
            <T k="authPages.suspended.title" />
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-fg-muted">
            <T k="authPages.suspended.body1" />
          </p>
          <p className="mt-3 text-sm leading-relaxed text-fg-muted">
            <T k="authPages.suspended.body2Pre" />{" "}
            <a
              href={DISCORD_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent underline underline-offset-2 hover:brightness-110"
            >
              <T k="authPages.suspended.discord" />
            </a>{" "}
            <T k="authPages.suspended.body2Post" />
          </p>

          <form action="/auth/signout" method="post" className="mt-6">
            <button
              type="submit"
              className="text-xs text-fg-muted underline underline-offset-4 transition hover:text-fg/70"
            >
              <T k="authPages.suspended.signOut" />
            </button>
          </form>
        </GlassPanel>
      </div>
    </main>
  );
}
