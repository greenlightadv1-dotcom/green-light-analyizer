import "server-only";

import { getRequestLocale } from "@/lib/i18n/request-locale";
import { log } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";
import { PRIVACY_CONSENT_VERSION, TERMS_CONSENT_VERSION, type ConsentMethod } from "@/lib/terms-consent";

/**
 * Records that this account accepted the current Terms and Privacy Policy:
 * one row in terms_acceptances (the record kept for audit: when, which
 * versions, how, in which language) and the accepted versions on the profile
 * (what the once-on-next-visit check reads). Both are service-role writes; an
 * account cannot mark itself as having accepted.
 *
 * Never throws: a failed write is logged, and the account is simply asked
 * again on its next visit (needsConsent), so nothing is lost.
 */
export async function recordTermsAcceptance(userId: string, method: ConsentMethod): Promise<boolean> {
  try {
    const service = createAdminClient();
    const acceptedAt = new Date().toISOString();
    const language = (await getRequestLocale()) === "ar" ? "ar" : "en";
    const { error: rowError } = await service.from("terms_acceptances").insert({
      profile_id: userId,
      terms_version: TERMS_CONSENT_VERSION,
      privacy_version: PRIVACY_CONSENT_VERSION,
      method,
      language,
      accepted_at: acceptedAt,
    });
    if (rowError) {
      log.error("terms_consent.record_failed", { error: rowError, method });
      return false;
    }
    const { error: profileError } = await service
      .from("profiles")
      .update({ terms_accepted_version: TERMS_CONSENT_VERSION, privacy_accepted_version: PRIVACY_CONSENT_VERSION, terms_accepted_at: acceptedAt })
      .eq("id", userId);
    if (profileError) {
      log.error("terms_consent.profile_failed", { error: profileError, method });
      return false;
    }
    return true;
  } catch (error) {
    log.error("terms_consent.record_error", { error, method });
    return false;
  }
}
