import type { AiEvaluation } from "../types/database.ts";

/** One "what next" button under an analysis result (v0.0.1). */
export type NextStep = "check_company" | "ask_g_reply" | "set_prices" | "analyze_another";

/**
 * Which next steps follow an analysis, in order. Pure, so the rule is tested.
 *
 * - A risky offer (red, or a harmful sender) puts "check the company" first,
 *   when the page has a company check to go to, and G is asked whether to
 *   reply at all rather than how.
 * - Otherwise G helps write the reply first.
 * - Setting your own prices is offered on every result: the creator's own
 *   price counts whenever it is higher than the stats price (rate-card.ts).
 * - "Analyze another offer" is always last.
 *
 * "Open a deal room" is not in this list: it is the main button above it.
 */
export function nextSteps(input: { risk: AiEvaluation; harmful: boolean; hasCompanyCheck: boolean }): NextStep[] {
  const risky = input.harmful || input.risk === "red";
  const steps: NextStep[] = [];
  if (risky && input.hasCompanyCheck) steps.push("check_company");
  steps.push("ask_g_reply");
  if (!risky) steps.push("set_prices");
  steps.push("analyze_another");
  return steps;
}
