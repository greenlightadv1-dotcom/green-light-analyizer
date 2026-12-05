import "server-only";

import { consumeGlobalBudget, consumeRateLimit } from "@/lib/rate-limit";
import type { PlanErrorCode } from "./copy";

/**
 * What stands between a creator and a model call on the Content Plan, checked
 * BEFORE the call: the per-minute and per-day limits (3 month plans and 30
 * section generations a day), then the global circuit breaker.
 *
 * The breaker is CONTENT_PLAN_AI_DAILY_LIMIT, a number of AI operations a day
 * across every account (default 200, deliberately low). When it is spent, AI
 * planning pauses with a clear message while Manual mode keeps working.
 */

export const DEFAULT_GLOBAL_DAILY_LIMIT = 200;

export function globalLimit(env: Record<string, string | undefined> = process.env): number {
  const n = Number(env.CONTENT_PLAN_AI_DAILY_LIMIT);
  return Number.isInteger(n) && n > 0 ? n : DEFAULT_GLOBAL_DAILY_LIMIT;
}

export type PlanAiKind = "month" | "section";

export async function checkPlanAi(kind: PlanAiKind, profileId: string): Promise<{ ok: true } | { ok: false; error: PlanErrorCode }> {
  const result = await consumeRateLimit(kind === "month" ? "content_plan_month" : "content_plan_section", profileId);
  if (!result.allowed) {
    if (result.window === "day") return { ok: false, error: kind === "month" ? "limit_day_month" : "limit_day_section" };
    return { ok: false, error: "limit_minute" };
  }
  if (!(await consumeGlobalBudget("content_plan_ai", globalLimit()))) return { ok: false, error: "paused" };
  return { ok: true };
}

/** Saving is not an AI call: only the per-minute / per-day write limit applies. */
export async function checkPlanWrite(profileId: string): Promise<{ ok: true } | { ok: false; error: PlanErrorCode }> {
  const result = await consumeRateLimit("content_plan_write", profileId);
  return result.allowed ? { ok: true } : { ok: false, error: "rate_write" };
}
