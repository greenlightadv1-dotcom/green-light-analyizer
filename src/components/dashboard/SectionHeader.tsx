/**
 * The page heading used across the app, as in the approved demo: a plain
 * title row with the page's main action at the end (2026-12-12).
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
    <header className="page-head mb-6 flex flex-wrap items-end justify-between gap-4">
      {/* min-w-0 + overflow-wrap: a long unbroken title (a sender's email in
          the deal room) wraps instead of widening the page on phones. */}
      <div className="min-w-0">
        <h1 className={`${compact ? "text-2xl sm:text-3xl" : "text-[28px] sm:text-[38px] sm:leading-[1.1]"} font-bold tracking-tight [overflow-wrap:anywhere] text-fg`}>
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-fg-muted">
            {description}
          </p>
        ) : null}
      </div>
      {action}
    </header>
  );
}
