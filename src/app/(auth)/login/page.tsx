import type { Metadata } from "next";
import Link from "next/link";
import { AccountClosedNotice, ForgotPasswordLink, ResetDoneNotice } from "@/components/auth/LoginRecovery";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { AccessNote } from "./AccessNote";
import { LoginForm } from "./LoginForm";
import { T } from "@/components/ui/T";
import { Alert } from "@/components/ui/Alert";
import { OrDivider, ProviderButtons } from "@/components/auth/ProviderButtons";
import { federatedProviders } from "@/lib/auth/federated";
import { isFederatedError } from "@/lib/auth/federated-core";
import { passkeysEnabled } from "@/lib/auth/passkeys";
import { PasskeyButton } from "@/components/auth/PasskeyButton";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reset?: string; closed?: string; error?: string }>;
}) {
  const { next, reset, closed, error } = await searchParams;
  // Google / Apple first (2026-12-13); the email form stays for every account
  // that already has a password.
  const providers = federatedProviders();
  // Passkeys (2026-12-22) sit with Google / Apple, above the email form.
  const passkeys = passkeysEnabled();

  return (
    <GlassPanel className="p-7 sm:p-8">
      <h1 className="text-2xl font-bold text-fg sm:text-3xl"><T k="authPages.login.title" /></h1>
      <p className="mt-1.5 text-sm text-fg-muted">
        <T k="authPages.login.tagline" />
      </p>

      {reset === "done" ? <ResetDoneNotice /> : null}
      {closed === "1" ? <AccountClosedNotice /> : null}
      {isFederatedError(error) ? (
        <div className="mt-4">
          <Alert>
            <T k={`authFlow.errors.${error}`} />{" "}
            {error === "no_account" ? (
              <Link href="/get-started" className="font-semibold underline underline-offset-2">
                <T k="authFlow.createAccount" />
              </Link>
            ) : null}
          </Alert>
        </div>
      ) : null}

      {providers.length || passkeys ? (
        <div className="mt-6">
          <div className="space-y-3">
            {passkeys ? <PasskeyButton next={next} /> : null}
            <ProviderButtons providers={providers} intent="signin" next={next} />
          </div>
          <OrDivider label={<T k="authFlow.orEmail" />} />
        </div>
      ) : null}

      <LoginForm next={next} />
      <ForgotPasswordLink />

      {/*
        Accounts are opened on Get Started (held until a reviewer approves
        them) or by an admin; this panel points there and to support. Payments are confirmed via Discord tickets (§4.3), not in-app
        billing.
      */}
      <AccessNote />

      <p className="mt-4 text-xs leading-relaxed text-fg-muted">
        <T k="authPages.login.consentPre" />{" "}
        <Link href="/terms" className="text-accent underline underline-offset-2">
          <T k="authPages.login.terms" />
        </Link>{" "}
        <T k="authPages.login.and" />{" "}
        <Link href="/privacy" className="text-accent underline underline-offset-2">
          <T k="authPages.login.privacy" />
        </Link>
        .
      </p>
    </GlassPanel>
  );
}
