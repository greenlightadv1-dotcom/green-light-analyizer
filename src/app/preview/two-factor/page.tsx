import type { Metadata } from "next";
import { TwoFactorForm } from "@/components/auth/TwoFactorForm";

export const metadata: Metadata = { title: "Two-factor check · Preview" };

export default function PreviewTwoFactor() {
  return (
    <div className="mx-auto max-w-md py-8">
      <TwoFactorForm />
    </div>
  );
}
