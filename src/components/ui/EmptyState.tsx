import Link from "next/link";
import { GlassPanel } from "./GlassPanel";
import { GLamp } from "@/components/g/GLamp";

/**
 * A screen or list with nothing to show yet: what will appear here and, when
 * there is one, the next step. Strings arrive already translated, so it
 * works in server and client components. Never put internal references
 * (spec sections, migration numbers, file paths) in either string.
 */
export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: { href: string; label: string };
}) {
  return (
    // G waits beside an empty list, as on the landing page (2026-12-12 redesign).
    <GlassPanel className="empty-state flex flex-col items-start gap-4 p-8 sm:flex-row sm:items-center">
      <span className="empty-state-g" aria-hidden>
        <GLamp size={40} />
      </span>
      <div className="flex min-w-0 flex-col items-start gap-2">
      <h2 className="text-base font-semibold text-fg">{title}</h2>
      <p className="max-w-xl text-sm leading-relaxed text-fg-muted">{body}</p>
      {action ? (
        <Link
          href={action.href}
          className="mt-2 inline-flex h-10 items-center rounded-full bg-brand-green px-5 text-sm font-semibold text-ink transition-colors hover:bg-[#57d61d] focus-visible:focus-ring"
        >
          {action.label}
        </Link>
      ) : null}
      </div>
    </GlassPanel>
  );
}
