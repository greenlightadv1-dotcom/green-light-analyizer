import type { Metadata } from "next";
import { PrepRoom } from "@/components/content-plan/PrepRoom";
import { previewPlanItems } from "@/lib/preview/content-plan-mock";

export const metadata: Metadata = { title: "Idea prep room · Preview" };

export default async function PreviewPrepRoom({ params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  return <PrepRoom demo hasProfile date={date} basePath="/preview/content-plan" items={previewPlanItems.filter((i) => i.plan_date === date)} />;
}
