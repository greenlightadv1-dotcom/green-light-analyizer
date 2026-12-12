import { PageEyebrow, PageHeadG } from "./PageHeadParts";

/**
 * The page heading used across the app: a soft forest band with the page's
 * section, G beside the title, a short lime mark under it, and the page's
 * main action at the end (the 2026-12-12 in-app redesign).
 */
export function SectionHeader({
  title,
  description,
  action,
  compact = false,
}: {
  title: React.ReactNode;
  /** Smaller title, for long data-driven titles such as a sender's address. */
  compact?: boolean;
  description?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <header className={`page-head mb-7 ${compact ? "page-head-compact" : ""}`}>
      <div className="relative flex flex-wrap items-end justify-between gap-4">
        {/* min-w-0 + overflow-wrap: a long unbroken title (a sender's email in
            the deal room) wraps instead of widening the page on phones. */}
        <div className="flex min-w-0 items-start gap-4">
          <PageHeadG compact={compact} />
          <div className="min-w-0">
            <PageEyebrow />
            <h1 className={`${compact ? "text-2xl sm:text-3xl" : "text-3xl sm:text-[2.6rem] sm:leading-[1.1]"} font-bold tracking-tight [overflow-wrap:anywhere] text-fg`}>
              {title}
            </h1>
            <span aria-hidden className="page-head-mark" />
            {description ? (
              <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-fg-secondary">
                {description}
              </p>
            ) : null}
          </div>
        </div>
        {action}
      </div>
    </header>
  );
}
