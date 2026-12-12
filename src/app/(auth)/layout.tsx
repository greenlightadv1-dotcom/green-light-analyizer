import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { ThemedLogo } from "@/components/brand/ThemedLogo";
import { PageTransition } from "@/components/ui/PageTransition";
import { T } from "@/components/ui/T";
import { AppBackdrop } from "@/components/ui/AppBackdrop";
import { GLamp } from "@/components/g/GLamp";

/**
 * Shared shell for the unauthenticated surfaces (sign in, forgot/reset
 * password, forced first-login reset). On large screens a deep-forest brand
 * panel sits beside the form, with G and the landing's light (the 2026-12-12
 * redesign); on phones only the form shows.
 */
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto grid min-h-screen w-full max-w-6xl gap-6 p-4 sm:p-6 lg:grid-cols-2 lg:p-8">
      <AppBackdrop />
      <aside className="auth-panel surface-forest relative hidden flex-col justify-between overflow-hidden p-10 lg:flex">
        <span aria-hidden className="auth-panel-light" />
        <Link href="/" aria-label="Green Light home" className="relative w-fit rounded-full focus-visible:focus-ring">
          <Logo variant="dark" size={44} priority />
        </Link>
        <div className="relative">
          <p className="text-5xl leading-[1.05] font-bold text-white">
            <T k="landing.headline" />
          </p>
          <ul className="mt-7 space-y-2.5 text-[15px] text-white/80">
            {(["price", "signal", "private"] as const).map((k) => (
              <li key={k} className="flex items-center gap-3">
                <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-brand-green shadow-[0_0_0_4px_rgba(98,232,35,0.18)]" />
                <T k={`authPanel.points.${k}`} />
              </li>
            ))}
          </ul>
        </div>
        {/* G greets the visitor, the same guide they meet on the landing. */}
        <div className="relative flex items-end gap-4">
          <GLamp size={64} state="happy" color="#62E823" />
          <p className="max-w-xs rounded-[18px] rounded-es-md border border-white/15 bg-white/10 px-4 py-3 text-sm leading-relaxed text-white/90 backdrop-blur">
            <T k="authPanel.gLine" />
          </p>
        </div>
      </aside>

      <div className="flex items-center justify-center py-8">
        <PageTransition>
          <div className="w-full max-w-md">
            <div className="mb-8 flex justify-center lg:hidden">
              <ThemedLogo size={48} />
            </div>
            {children}
          </div>
        </PageTransition>
      </div>
    </main>
  );
}
