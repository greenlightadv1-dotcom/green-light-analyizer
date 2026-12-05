import type { Metadata } from "next";
import { PlanCalendar } from "@/components/content-plan/PlanCalendar";
import { previewPlanItems } from "@/lib/preview/content-plan-mock";

export const metadata: Metadata = { title: "Content Plan · Preview" };

export default function PreviewContentPlan() {
  return <PlanCalendar demo basePath="/preview/content-plan" hasProfile items={previewPlanItems} year={2026} month={12} />;
}
