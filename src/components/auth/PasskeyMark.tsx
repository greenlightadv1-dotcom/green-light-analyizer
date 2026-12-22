/** A simple fingerprint mark for passkey buttons (decorative). */
export function PasskeyMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      <path d="M12 11c0 3.5-1 6.5-2.5 9" />
      <path d="M8.5 7.6A5 5 0 0 1 17 11c0 1.6-.1 3.1-.4 4.6" />
      <path d="M5.3 8.5A8 8 0 0 1 20 11c0 .7 0 1.4-.1 2" />
      <path d="M7 11a5 5 0 0 0 0 .3c0 2.6-.6 5-1.7 7" />
      <path d="M14.5 13.5c-.2 2.4-.8 4.7-1.8 6.6" />
      <path d="M4 15.5c.6-1.4 1-2.9 1-4.5" />
    </svg>
  );
}
