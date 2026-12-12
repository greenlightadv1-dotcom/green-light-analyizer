"use client";

import { ThemedLogo } from "@/components/brand/ThemedLogo";
import { SendInviteModal } from "@/components/outreach/SendInviteModal";
import { ThemeMenu } from "@/components/ui/ThemeMenu";
import { LanguageMenu } from "@/components/ui/LanguageMenu";
import { useTranslation } from "@/components/LocaleProvider";
import { signOutG } from "@/components/g/events";
import type { Profile } from "@/lib/auth";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { MobileNav } from "./MobileNav";

export function TopBar({
  profile,
  basePath = "",
  demo = false,
}: {
  profile: Profile;
  /** Link prefix for the mobile menu; the UI preview passes "/preview". */
  basePath?: string;
  /** UI preview: render the bar without a working sign-out. */
  demo?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <header className="glass-panel-solid mb-6 flex items-center justify-between gap-4 rounded-full px-3 py-2 sm:px-4">
      <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
        <MobileNav role={profile.role} basePath={basePath} />
        <ThemedLogo size={30} />
      </div>

      <div className="hidden min-w-0 ps-2 lg:block">
        {/* The greeting follows the visitor's own clock, which the server
            cannot know, so the first paint may differ by a word. */}
        <p className="truncate text-sm font-medium text-fg" suppressHydrationWarning>
          {greeting(t)}{t("appShell.greetSep")}<span className="font-semibold">{profile.full_name?.split(" ")[0]}</span>
        </p>
        <p className="text-xs text-fg-muted capitalize">
          {profile.role}
        </p>
      </div>

      <div className="flex items-center gap-2">
        {profile.role === "admin" ? <SendInviteModal /> : null}
        {profile.role !== "admin" ? <NotificationBell basePath={basePath} demoCount={demo ? 2 : undefined} /> : null}
        <LanguageMenu />
        <ThemeMenu />

        <form action={demo ? undefined : "/auth/signout"} method="post" onSubmit={signOutG}>
          <button
            type={demo ? "button" : "submit"}
            onClick={demo ? signOutG : undefined}
            className="h-9 rounded-full border border-line px-4 text-xs font-semibold text-fg-secondary transition-colors hover:bg-surface-hover hover:text-fg focus-visible:focus-ring"
          >
            {t("topbar.signOut")}
          </button>
        </form>
      </div>
    </header>
  );
}

function greeting(t: (k: string) => string): string {
  const h = new Date().getHours();
  return t(h < 12 ? "appShell.morning" : h < 18 ? "appShell.afternoon" : "appShell.evening");
}
