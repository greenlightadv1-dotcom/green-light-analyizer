import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";

/**
 * Every server action that spends money, shared provider quota, or another
 * party's inbox must consume its rate limit. The actions import "server-only"
 * and cannot run here, so this checks the source, the way config.test.ts does:
 * crude, but it fails the moment someone deletes or renames the call.
 */

const SRC = new URL("../", import.meta.url);

function functionBody(file: string, name: string): string {
  const source = readFileSync(new URL(file, SRC), "utf8");
  const start = source.indexOf(`export async function ${name}(`);
  assert.ok(start !== -1, `${name} not found in ${file}`);
  const next = source.indexOf("\nexport ", start + 1);
  return source.slice(start, next === -1 ? undefined : next);
}

const GUARDED: [file: string, fn: string, action: string][] = [
  ["app/(app)/analyzer/actions.ts", "analyzeOffer", "ai_analyze_offer"],
  ["app/(app)/analyzer/actions.ts", "createDealFromAnalysis", "analyzer_create_deal"],
  ["app/(app)/discover/actions.ts", "previewOfferToCreator", "ai_offer_preview"],
  ["app/(app)/discover/actions.ts", "sendOfferToCreator", "offer_send"],
  ["app/(app)/inbox/[chatId]/actions.ts", "sendMessage", "message_send"],
  ["app/(app)/inbox/[chatId]/actions.ts", "sendMessage", "analyzer_first_email"],
  ["app/(app)/inbox/[chatId]/actions.ts", "analyzeCompany", "ai_company_intel"],
  ["app/(app)/pricing/actions.ts", "redeemCode", "promo_redeem"],
  ["lib/invites/actions.ts", "sendJoinInvite", "join_invite"],
  ["lib/media-kit/actions.ts", "detectNiche", "ai_detect_niche"],
  ["lib/media-kit/actions.ts", "summarizeInstagramAudience", "ai_audience_comments"],
  ["lib/media-kit/actions.ts", "syncYoutubeStats", "platform_sync"],
  ["lib/media-kit/actions.ts", "syncVerifiedGeo", "platform_sync"],
  ["lib/media-kit/actions.ts", "syncInstagramStats", "platform_sync"],
  ["app/api/g/route.ts", "POST", "g_chat"],
  ["app/(app)/settings/actions.ts", "closeMyAccount", "account_close"],
  ["app/(app)/admin/users/actions.ts", "resetUserPassword", "admin_account_write"],
  ["app/(app)/admin/users/actions.ts", "deleteUserAccount", "admin_account_write"],
  ["app/api/g/applicant/route.ts", "POST", "g_applicant"],
  ["app/api/style/voice-sample/route.ts", "POST", "voice_transcribe"],
  ["app/(app)/g-room/actions.ts", "tryLessonInPlan", "g_room_write"],
  ["app/(app)/settings/voice-actions.ts", "learnMyVoice", "voice_learn"],
  ["app/(app)/content-plan/news-actions.ts", "generateNewsSuggestion", "news_script"],
  ["app/(app)/content-plan/news-actions.ts", "answerNewsSuggestion", "news_write"],
  ["app/(app)/settings/news-actions.ts", "saveNewsInterests", "news_write"],
  ["app/(app)/settings/news-actions.ts", "resetNewsInterests", "news_write"],
  ["app/api/uploads/avatar/route.ts", "POST", "upload"],
  ["app/api/uploads/documents/route.ts", "POST", "upload"],
  ["app/get-started/actions.ts", "submitAccessRequest", "access_request"],
  ["app/(app)/collaborations/actions.ts", "saveBrief", "collab_write"],
  ["lib/campaign/actions.ts", "saveCampaignDestination", "collab_write"],
  ["app/verification/actions.ts", "startVerification", "verification_write"],
  ["app/verification/actions.ts", "saveVerificationDetails", "verification_write"],
  ["app/verification/actions.ts", "submitVerification", "verification_write"],
  ["app/verification/actions.ts", "sendEmailCode", "email_code_send"],
  ["app/verification/actions.ts", "confirmEmailCode", "email_code_check"],
  ["app/(app)/wallet/actions.ts", "fundDeal", "wallet_write"],
  ["app/(app)/wallet/actions.ts", "startWork", "wallet_write"],
  ["app/(app)/wallet/actions.ts", "releaseDeal", "wallet_write"],
  ["app/(app)/wallet/actions.ts", "cancelEscrow", "wallet_write"],
  ["app/(app)/wallet/actions.ts", "requestWithdrawal", "wallet_write"],
  ["app/(app)/admin/wallet/actions.ts", "creditCompany", "wallet_write"],
  ["app/(app)/admin/wallet/actions.ts", "resolveWithdrawal", "wallet_write"],
  ["app/(app)/team/actions.ts", "setRepresentativeScope", "team_write"],
  ["app/(app)/team/actions.ts", "saveRepresentedCompany", "team_write"],
  ["app/apply/actions.ts", "saveApplicationDetails", "application_write"],
  ["app/apply/actions.ts", "submitApplication", "application_write"],
  ["app/apply/actions.ts", "requestResumeLink", "access_request"],
  ["app/activate/actions.ts", "activateAccount", "activation"],
  ["app/(auth)/forgot-password/actions.ts", "requestPasswordReset", "password_reset"],
  ["app/(auth)/forgot-password/actions.ts", "requestPasswordReset", "password_reset_client"],
  ["app/apply/continue/route.ts", "GET", "activation"],
  ["app/api/applications/documents/route.ts", "POST", "upload"],
  ["app/api/verification/documents/route.ts", "POST", "upload"],
  ["app/(app)/content/actions.ts", "saveContentItem", "content_write"],
  ["app/(app)/content/actions.ts", "deleteContentItem", "content_write"],
  ["app/(app)/content/actions.ts", "decideIdea", "content_write"],
  ["app/(app)/shortlists/actions.ts", "createShortlist", "shortlist_write"],
  ["app/(app)/shortlists/actions.ts", "renameShortlist", "shortlist_write"],
  ["app/(app)/shortlists/actions.ts", "deleteShortlist", "shortlist_write"],
  ["lib/connect/actions.ts", "syncConnectedAccount", "platform_sync"],
  ["app/(app)/shortlists/actions.ts", "addToShortlist", "shortlist_write"],
  ["app/(app)/shortlists/actions.ts", "removeFromShortlist", "shortlist_write"],
  ["app/(app)/portfolio/actions.ts", "savePortfolioItem", "portfolio_write"],
  ["app/(app)/portfolio/actions.ts", "deletePortfolioItem", "portfolio_write"],
  ["app/(app)/portfolio/actions.ts", "movePortfolioItem", "portfolio_write"],
  ["app/(app)/portfolio/actions.ts", "savePublicVisibility", "portfolio_write"],
  ["app/(app)/collaborations/actions.ts", "inviteCreator", "collab_write"],
  ["app/(app)/collaborations/actions.ts", "withdrawInvitation", "collab_write"],
  ["app/(app)/collaborations/actions.ts", "reviseInvitation", "collab_write"],
  ["app/(app)/collaborations/actions.ts", "respondToInvitation", "collab_write"],
  ["app/(app)/collaborations/actions.ts", "proposeTerms", "collab_write"],
  ["app/(app)/collaborations/actions.ts", "confirmTerms", "collab_write"],
  ["app/(app)/collaborations/actions.ts", "addDeliverable", "collab_write"],
  ["app/(app)/collaborations/actions.ts", "removeDeliverable", "collab_write"],
  ["app/(app)/collaborations/actions.ts", "submitDeliverable", "collab_write"],
  ["app/(app)/collaborations/actions.ts", "reviewDeliverable", "collab_write"],
  ["app/(app)/collaborations/actions.ts", "completeCollaboration", "collab_write"],
  ["app/(app)/collaborations/actions.ts", "cancelCollaboration", "collab_write"],
];

for (const [file, fn, action] of GUARDED) {
  test(`${fn} consumes the ${action} rate limit`, () => {
    assert.ok(
      functionBody(file, fn).includes(`consumeRateLimit("${action}"`),
      `${fn} in ${file} no longer calls consumeRateLimit("${action}", …)`,
    );
  });
}

test("reply drafting is limited on both the creator and the company path", () => {
  const actions = readFileSync(new URL("app/(app)/inbox/[chatId]/actions.ts", SRC), "utf8");
  const calls = actions.match(/consumeRateLimit\("ai_reply_draft"/g) ?? [];
  assert.ok(calls.length >= 2, "generateReply and negotiationDraft must each consume ai_reply_draft");
});

test("every guarded action has rules defined", () => {
  const rules = readFileSync(new URL("lib/rate-limit.ts", SRC), "utf8");
  for (const action of new Set(GUARDED.map(([, , a]) => a))) {
    assert.match(rules, new RegExp(`\\n  ${action}: \\[`), `no RULES entry for ${action}`);
  }
});
