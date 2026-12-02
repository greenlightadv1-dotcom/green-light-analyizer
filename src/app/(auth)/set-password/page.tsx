import type { Metadata } from "next";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { SetPasswordForm } from "./SetPasswordForm";
import { T } from "@/components/ui/T";

export const metadata: Metadata = { title: "Set your password" };

/**
 * Reached only via the middleware guard. Nothing else in the product is
 * navigable while `must_change_password` is set (§4.2).
 */
export default function SetPasswordPage() {
  return (
    <GlassPanel className="p-7 sm:p-8">
      <h1 className="text-2xl font-bold text-fg sm:text-3xl"><T k="authPages.setPassword.title" /></h1>
      <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">
        <T k="authPages.setPassword.body" />
      </p>

      <SetPasswordForm />
    </GlassPanel>
  );
}
