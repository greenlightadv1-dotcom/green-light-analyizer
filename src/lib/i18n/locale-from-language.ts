import { DEFAULT_LOCALE, type LocaleCode } from "./locales.ts";

/** Maps a creator's stored content language to a site language, for work with no browser (webhooks, cron). */
export function localeFromLanguage(language: string | null | undefined): LocaleCode {
  const l = (language ?? "").trim().toLowerCase();
  if (l.startsWith("ar") || l.includes("عرب")) return "ar";
  return DEFAULT_LOCALE;
}
