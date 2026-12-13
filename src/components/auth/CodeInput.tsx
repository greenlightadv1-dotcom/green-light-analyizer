"use client";

/** One field for a 6-digit code: numeric keypad on phones, and the phone's one-time-code autofill. */
export function CodeInput({ label, name = "code", autoFocus = false }: { label: string; name?: string; autoFocus?: boolean }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-fg-muted">{label}</span>
      <input
        name={name}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]{6,7}"
        maxLength={7}
        required
        autoFocus={autoFocus}
        dir="ltr"
        placeholder="123456"
        className="h-14 w-full rounded-control border border-line-strong bg-surface px-4 text-center font-mono text-2xl tracking-[0.5em] text-fg placeholder:text-fg-muted/40 focus:border-forest focus:ring-3 focus:ring-brand-green/30 focus:outline-none dark:focus:border-brand-green"
      />
    </label>
  );
}
