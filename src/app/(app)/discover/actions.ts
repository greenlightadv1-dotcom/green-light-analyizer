"use server";

import { representationOf } from "@/lib/company-access-server";
import { companyDetailsComplete } from "@/lib/onboarding";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { evaluateOffer } from "@/lib/ai/evaluate";
import type { EvaluationResult } from "@/lib/ai/types";
import { requireRole } from "@/lib/auth";
import { quoteSecret, signQuote, verifyQuote, type OfferQuote } from "@/lib/deals/offer-quote";
import { buildEvaluationInput } from "@/lib/deals/queries";
import { log } from "@/lib/log";
import { maskSensitiveData } from "@/lib/mask";
import { consumeRateLimit } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyNewDeal } from "@/lib/whatsapp";
import { pushNewDeal } from "@/lib/push/notify";
import type { SponsorshipType } from "@/lib/types/database";
import { getRequestLocale } from "@/lib/i18n/request-locale";
import { serverText } from "@/lib/i18n/request-locale";

const SPONSORSHIP_TYPES: SponsorshipType[] = [
  "video_dedicated",
  "integration",
  "story_share",
  "live_mention",
  "post",
  "other",
];

/** Mirrors AnalyzerForm's "EG, SA, AE" -> ["EG","SA","AE"] parsing exactly. */
function parseCountries(input: string): string[] {
  return input
    .split(/[,\n]/)
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean)
    .slice(0, 20);
}

export type OfferPreviewState = {
  error: string | null;
  result:
    | (EvaluationResult & {
        creator_id: string;
        creator_name: string;
        offered_amount: number | null;
        sponsorship_type: SponsorshipType;
        target_countries: string[];
        offer_text: string;
        /** Signs everything above that the deal will store; see offer-quote.ts. */
        quote_token: string | null;
      })
    | null;
};

export type SendOfferState = { error: string | null };

/**
 * A company previews what the Co-Pilot makes of an offer before sending it —
 * the Discover equivalent of the Manual Analyzer's `analyzeOffer()` (§5.1).
 *
 * Nothing is persisted here. `buildEvaluationInput` reads `media_kits`
 * through the *company's own* client: migration 0010 opened that table's
 * SELECT to the company role precisely so this call sees the creator's real
 * reach data rather than silently pricing off nulls.
 */
export async function previewOfferToCreator(
  _prev: OfferPreviewState,
  formData: FormData,
): Promise<OfferPreviewState> {
  const profile = await requireRole("company", "admin");
  // 0034: a representative may use Discover only with discovery.view, the same
  // rule the page and creator_directory() apply; the actions must not be a way around it.
  const rep = await representationOf(profile);
  if (rep && !rep.scopes.includes("discovery.view")) return { error: await serverText("Your company has not given you access to Discover.", "لم تمنحك شركتك صلاحية استخدام Discover."), result: null };

  const creatorId = String(formData.get("creator_id") ?? "").trim();
  const creatorName = String(formData.get("creator_name") ?? "").trim();
  const offerText = String(formData.get("message_text") ?? "").trim();
  const sponsorshipType = String(
    formData.get("sponsorship_type") ?? "",
  ) as SponsorshipType;
  const amountRaw = Number(formData.get("offered_amount") ?? 0);
  const offeredAmount =
    Number.isFinite(amountRaw) && amountRaw > 0 ? amountRaw : null;
  const targetCountries = parseCountries(
    String(formData.get("target_countries") ?? ""),
  );

  if (!creatorId) return { error: await serverText("Pick a creator first.", "اختر صانع محتوى أولًا."), result: null };
  if (!offerText) return { error: await serverText("Write the offer.", "اكتب العرض."), result: null };
  if (!SPONSORSHIP_TYPES.includes(sponsorshipType)) {
    return { error: await serverText("Pick what you're asking for.", "اختر ما تطلبه."), result: null };
  }
  if (offerText.length > 20000) {
    return { error: await serverText("That offer is too long to analyse.", "هذا العرض أطول من أن يُحلَّل."), result: null };
  }

  // Keyed to the company doing the previewing, not the creator being priced —
  // otherwise one company could exhaust a creator's quota and lock every other
  // company out of offering to them.
  const limit = await consumeRateLimit("ai_offer_preview", profile.id);
  if (!limit.allowed) return { error: limit.message, result: null };

  const input = await buildEvaluationInput(creatorId, {
    sponsorship_type: sponsorshipType,
    target_countries: targetCountries.length ? targetCountries : null,
    offer_text: offerText,
  });

  // The company's stated amount joins the §7.4 high-value test. It can only
  // make the cap stricter, so a company inflating it only rates itself down.
  const result = await evaluateOffer({ ...input, offered_amount_usd: offeredAmount, locale: await getRequestLocale() });

  const secret = quoteSecret(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const quote: OfferQuote = {
    companyId: profile.id,
    creatorId,
    offerText,
    sponsorshipType,
    targetCountries,
    risk: result.risk,
    recommendedPriceUsd: result.recommended_price_usd,
    offeredAmount,
  };

  return {
    error: null,
    result: {
      ...result,
      creator_id: creatorId,
      creator_name: creatorName,
      offered_amount: offeredAmount,
      sponsorship_type: sponsorshipType,
      target_countries: targetCountries,
      offer_text: offerText,
      quote_token: secret ? signQuote(secret, quote) : null,
    },
  };
}

/**
 * Turn a previewed offer into a Deal Chat Room — the company-initiated twin
 * of `createDealFromAnalysis` (§3, §5.5).
 *
 * Written as service_role for the same reason that one is: `ai_evaluation`
 * and `offered_amount` are withheld from `authenticated` by column grant, so
 * the client about to be rated cannot assert either — true for a company
 * rating a creator exactly as it is for a creator rating themselves.
 *
 * `creatorId` arrives as plain form data, not something migration 0010's RLS
 * already checked, so it is re-validated against `profiles` here with the
 * service client before it drives an insert — the directory only listed
 * active creators, but nothing stops a tampered request naming any id.
 *
 * The same goes for the rating and price: they come back from the preview
 * through the browser, so they are stored only under a valid quote signature
 * (offer-quote.ts) — otherwise a company could rate its own offer green.
 */
export async function sendOfferToCreator(
  _prev: SendOfferState,
  formData: FormData,
): Promise<SendOfferState> {
  const profile = await requireRole("company", "admin");
  // 0034: a representative may use Discover only with discovery.view, the same
  // rule the page and creator_directory() apply; the actions must not be a way around it.
  const rep = await representationOf(profile);
  if (rep && !rep.scopes.includes("discovery.view")) return { error: await serverText("Your company has not given you access to Discover.", "لم تمنحك شركتك صلاحية استخدام Discover.") };

  // Onboarding gate (feature 2): a company sends offers only once it has said
  // who it is, so a creator never receives an offer from a blank account.
  // Admins (support/testing) are exempt.
  if (profile.role === "company" && !companyDetailsComplete(profile)) {
    return { error: await serverText("Complete your company details on the Get set up page before sending offers.", "أكمل بيانات شركتك في صفحة الإعداد قبل إرسال العروض.") };
  }

  const creatorId = String(formData.get("creator_id") ?? "").trim();
  const offerText = String(formData.get("offer_text") ?? "").trim();
  const sponsorshipType = String(
    formData.get("sponsorship_type") ?? "",
  ) as SponsorshipType;
  const targetCountries = parseCountries(
    String(formData.get("target_countries") ?? ""),
  );
  const risk = String(formData.get("risk") ?? "");
  const price = Number(formData.get("recommended_price_usd") ?? 0);
  const offeredAmountRaw = Number(formData.get("offered_amount") ?? 0);
  const offeredAmount =
    Number.isFinite(offeredAmountRaw) && offeredAmountRaw > 0 ? offeredAmountRaw : null;

  if (!creatorId || !offerText || !SPONSORSHIP_TYPES.includes(sponsorshipType)) {
    return { error: await serverText("This offer is incomplete. Preview it again.", "هذا العرض غير مكتمل. اعرض معاينته مرة أخرى.") };
  }

  const secret = quoteSecret(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const check = secret
    ? verifyQuote(secret, String(formData.get("quote_token") ?? ""), {
        companyId: profile.id,
        creatorId,
        offerText,
        sponsorshipType,
        targetCountries,
        risk,
        recommendedPriceUsd: price,
        offeredAmount,
      })
    : "invalid";
  if (check === "expired") {
    return { error: await serverText("This preview has expired. Preview the offer again before sending.", "انتهت صلاحية المعاينة. اعرض معاينة العرض مرة أخرى قبل الإرسال.") };
  }
  if (check !== "ok") {
    log.warn("offer_send.quote_rejected", { company_id: profile.id, creator_id: creatorId });
    return { error: await serverText("This offer changed after it was previewed. Preview it again before sending.", "تغيّر العرض بعد معاينته. اعرض المعاينة مرة أخرى قبل الإرسال.") };
  }

  const limit = await consumeRateLimit("offer_send", profile.id);
  if (!limit.allowed) return { error: limit.message };

  const admin = createAdminClient();

  const { data: creator } = await admin
    .from("profiles")
    .select("id, role, banned_at, whatsapp_number, whatsapp_notifications_enabled")
    .eq("id", creatorId)
    .maybeSingle();

  if (!creator || creator.role !== "creator" || creator.banned_at) {
    return { error: await serverText("This creator is not available for offers.", "هذا الصانع غير متاح لاستقبال العروض.") };
  }

  const { maskedText, isMasked, matched } = maskSensitiveData(offerText);

  const { data: chat, error } = await admin
    .from("deal_chats")
    .insert({
      creator_id: creatorId,
      company_id: profile.id,
      // Never the company's real email (0043 enforces it): in-app rooms show
      // the company's name, and both sides talk only through the platform.
      sender_email: profile.full_name,
      deal_status: "new",
      offered_amount:
        offeredAmount ?? (Number.isFinite(price) && price > 0 ? price : null),
      // Kept distinct from offered_amount above: here they can legitimately be
      // equal (a company sending the recommendation as its offer), but they
      // mean different things and the deal room shows both.
      recommended_price_usd: Number.isFinite(price) && price > 0 ? price : null,
      ai_evaluation: ["green", "yellow", "red"].includes(risk)
        ? (risk as "green" | "yellow" | "red")
        : null,
      sponsorship_type: sponsorshipType,
      target_countries: targetCountries.length ? targetCountries : null,
    })
    .select("id")
    .single();

  if (error || !chat) {
    log.error("offer_send.deal_insert_failed", { company_id: profile.id, creator_id: creatorId, error });
    return { error: await serverText("The offer could not be sent. Try again in a moment.", "تعذّر إرسال العرض. حاول مرة أخرى بعد قليل.") };
  }

  // The opening message is the offer itself, so a room without it is a
  // broken room: take the room back out rather than leave an empty one.
  const { error: messageError } = await admin.from("messages").insert({
    chat_id: chat.id,
    sender_id: profile.id,
    message_text: maskedText,
    is_masked: isMasked,
  });
  if (messageError) {
    log.error("offer_send.message_insert_failed", { chat_id: chat.id, error: messageError });
    await admin.from("deal_chats").delete().eq("id", chat.id);
    return { error: await serverText("The offer could not be sent. Try again in a moment.", "تعذّر إرسال العرض. حاول مرة أخرى بعد قليل.") };
  }

  notifyNewDeal(creator, `New in-app offer from ${profile.full_name}.`);
  pushNewDeal(creator.id);

  // The company wrote this themselves, so — unlike the Manual Analyzer's
  // "pasted someone else's message" case — this IS their own violation to
  // log if the filter fired.
  if (isMasked) {
    const { error: logError } = await admin.from("violation_logs").insert({
      profile_id: profile.id,
      chat_id: chat.id,
      matched_rules: matched,
      redacted_excerpt: `[sent via Discover] ${maskedText.slice(0, 400)}`,
    });
    if (logError) log.error("violation_log.insert_failed", { chat_id: chat.id, error: logError });
  }

  revalidatePath("/inbox");
  redirect(`/inbox/${chat.id}`);
}
