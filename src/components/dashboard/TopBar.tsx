"use client";

import { useEffect } from "react";
import { ThemedLogo } from "@/components/brand/ThemedLogo";
import { UserAvatar } from "./UserAvatar";
import { SendInviteModal } from "@/components/outreach/SendInviteModal";
import { InviteButton } from "@/components/invites/InviteButton";
import { ThemeMenu } from "@/components/ui/ThemeMenu";
import { LanguageMenu } from "@/components/ui/LanguageMenu";
import { useTranslation } from "@/components/LocaleProvider";
import { emitG, signOutG } from "@/components/g/events";
import { GLamp } from "@/components/g/GLamp";
import type { Profile } from "@/lib/auth";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { MobileNav } from "./MobileNav";
import { isCreatorLocked } from "@/lib/subscription";

/**
 * The app's top bar, as in the approved demo: search, Ask G (Ctrl/Cmd K),
 * language, theme, notifications and the account. Search hands its words to
 * the deal inbox, which filters by them.
 */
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

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        emitG({ type: "open" });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="app-top mb-6">
      <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
        <MobileNav role={profile.role} basePath={basePath} locked={isCreatorLocked(profile)} />
        <ThemedLogo size={30} />
      </div>

      <form action={`${basePath}/inbox`} role="search" className="app-search">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" className="h-[18px] w-[18px] shrink-0" aria-hidden>
          <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" />
        </svg>
        <label htmlFor="app-search" className="sr-only">{t("appShell.searchLabel")}</label>
        <input id="app-search" type="search" name="q" maxLength={200} placeholder={t("appShell.searchPlaceholder")} />
      </form>

      <div className="ms-auto flex items-center gap-2">
        <button
          type="button"
          onClick={() => emitG({ type: "open" })}
          className="app-askbtn focus-visible:focus-ring"
        >
          <GLamp size={30} />
          <span>{t("appShell.askG")}</span>
          <kbd className="hidden xl:inline">Ctrl K</kbd>
        </button>
        {/* Owner decision (2026-12-25): "Invite to join" is for admins only. */}
        {profile.role === "admin" ? <InviteButton inviterName={profile.full_name ?? ""} demo={demo} /> : null}
        {profile.role === "admin" ? <SendInviteModal /> : null}
        {profile.role !== "admin" ? <NotificationBell basePath={basePath} demoCount={demo ? 2 : undefined} /> : null}
        <LanguageMenu />
        <ThemeMenu />
        <UserAvatar name={profile.full_name} avatarUrl={profile.avatar_url} className="app-avatar is-top" title={profile.full_name ?? undefined} />
        <form action={demo ? undefined : "/auth/signout"} method="post" onSubmit={signOutG}>
          <button
            type={demo ? "button" : "submit"}
            onClick={demo ? signOutG : undefined}
            aria-label={t("topbar.signOut")}
            title={t("topbar.signOut")}
            className="app-iconbtn focus-visible:focus-ring"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px] rtl:-scale-x-100" aria-hidden>
              <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11" />
            </svg>
          </button>
        </form>
      </div>
    </header>
  );
}
