/** The text of the downloaded recovery-codes file (browser-safe; no crypto). */
export function recoveryCodesFileText(codes: readonly string[], when: Date = new Date()): string {
  return [
    "Green Light — two-factor recovery codes",
    `Made on ${when.toISOString().slice(0, 10)}`,
    "",
    "Each code works once. Use one on the sign-in code page if you lose the phone",
    "with your authenticator app; it turns two-factor sign-in off so you can get in.",
    "Keep this file somewhere safe and private.",
    "",
    ...codes,
    "",
  ].join("\n");
}
