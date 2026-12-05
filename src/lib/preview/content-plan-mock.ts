import type { PlanItem } from "../content-plan/rules.ts";

/** Invented plan items for the signed-out /preview routes. Not real data. */
const base = { user_id: "preview", media_kit_id: null, created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z" } as const;

export const previewPlanItems: PlanItem[] = [
  { ...base, news_refs: [], id: "00000000-0000-4000-8000-000000000001", plan_date: "2026-12-08", status: "idea", source: "ai", title: "ختمت إلدن رينج بدون سلاح!! 😱", idea: "نختم اللعبة كاملة بدون استخدام أي سلاح ونشوف مين البوس الأصعب.", hook: "", scenes: [], script: "", thumbnail_brief: "" },
  { ...base, id: "00000000-0000-4000-8000-000000000002", plan_date: "2026-12-11", status: "drafting", source: "ai", title: "أصعب بوس في ماينكرافت هارد كور", idea: "تحدي الهاردكور مع بوس جديد وتحديث الأسبوع.", hook: "النهاردة هواجه البوس اللي كل الناس بتقول إنه مستحيل. جاهز؟", scenes: [{ see: "لقطة قريبة للاعب قبل البوس", say: "ده آخر بوس في الرحلة", seconds: 15 }, { see: "قتال البوس", say: "أول ضربة وقعتني!", seconds: 40 }], script: "", thumbnail_brief: "وجه مصدوم يمين الصورة، خلفية حمراء، نص قصير: مستحيل؟", news_refs: [{ title: "Minecraft update adds new boss", source: "IGN" }] },
  { ...base, news_refs: [], id: "00000000-0000-4000-8000-000000000003", plan_date: "2026-12-11", status: "idea", source: "manual", title: "ريأكشن باجات فورتنايت", idea: "أغرب باجات الأسبوع.", hook: "", scenes: [], script: "", thumbnail_brief: "" },
  { ...base, news_refs: [], id: "00000000-0000-4000-8000-000000000004", plan_date: "2026-12-16", status: "ready", source: "ai", title: "تحدي 24 ساعة في لعبة واحدة", idea: "نلعب 24 ساعة متواصلة لعبة واحدة ونشوف مين هيستسلم الأول.", hook: "", scenes: [], script: "", thumbnail_brief: "" },
];
