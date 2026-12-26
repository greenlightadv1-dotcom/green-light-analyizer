import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { BUCKET } from "@/lib/verification/documents-server";
import { IDENTITY_DOC_TYPES } from "@/lib/verification/identity-consent";

/**
 * Delete the identity images (ID front, ID back, selfie) of a case that has
 * just been decided, approved or rejected (owner's decision, 2026-12-26;
 * migration 0061). Only the result stays: the case's status and when it was
 * reviewed. Each image is first marked purged in the database, which refuses
 * unless the case is decided, then its file is deleted and the deletion
 * confirmed. A file that could not be deleted stays marked and the daily
 * retention cron retries it.
 *
 * Called only for the case a reviewer has just decided, never as a sweep, so
 * images of cases decided before this existed are left for the owner's call.
 */
export async function purgeIdentityImages(caseId: string): Promise<{ deleted: number; failed: number }> {
  const service = createAdminClient();
  const { data: docs, error } = await service
    .from("verification_documents")
    .select("id")
    .eq("case_id", caseId)
    .in("doc_type", [...IDENTITY_DOC_TYPES])
    .is("removed_at", null);
  if (error) {
    log.error("verification.identity_purge_list_failed", { error });
    return { deleted: 0, failed: 0 };
  }
  let deleted = 0;
  let failed = 0;
  for (const doc of docs ?? []) {
    const { data: path, error: markError } = await service.rpc("verification_identity_purge_mark", { p_doc: doc.id });
    if (markError || !path) {
      // 'not_due': the case is not decided (an enhanced review still waiting
      // for its second reviewer). Nothing to do yet.
      if (!/retention:not_due/.test(markError?.message ?? "")) log.error("verification.identity_purge_mark_failed", { error: markError });
      continue;
    }
    const { error: removeError } = await service.storage.from(BUCKET).remove([path]);
    if (removeError) {
      failed += 1;
      log.error("verification.identity_purge_remove_failed", { error: removeError });
      await service.rpc("verification_purge_failed", { p_doc: doc.id, p_code: "storage_error" });
      continue;
    }
    await service.rpc("verification_purge_confirm", { p_doc: doc.id });
    deleted += 1;
  }
  return { deleted, failed };
}
