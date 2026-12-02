import "server-only";
import { cookies } from "next/headers";
import { DEFAULT_LOCALE, isLocaleCode, type LocaleCode } from "./locales";

/**
 * The language the signed-in person is using the site in, read from the
 * `gl_locale` cookie that LocaleProvider keeps in step with their choice.
 * Server actions use it to make AI output and fixed fallback text match the
 * site. Falls back to the default for a first visit or a blocked cookie.
 */
export async function getRequestLocale(): Promise<LocaleCode> {
  try {
    const value = (await cookies()).get("gl_locale")?.value;
    return value && isLocaleCode(value) ? value : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

/**
 * Picks the Arabic wording when the person is using the site in Arabic.
 * For one-off server-action messages that are not worth a dictionary key.
 */
export async function serverText(en: string, ar: string): Promise<string> {
  return (await getRequestLocale()) === "ar" ? ar : en;
}
