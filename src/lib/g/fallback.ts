import type { Role } from "../types/database.ts";
import { allowedProposals, type CollabSummary, type GProposal, type NextStep, type ProposalScope } from "./collab.ts";
import type { GLocale, Intent } from "./conversation.ts";
import type { DealRoomBrief } from "./dealroom.ts";

/**
 * G's prepared actions when the AI engine cannot answer (no NVIDIA key, rate
 * limit, outage, or a rejected reply). Pure — tested in fallback.test.ts.
 *
 * Every proposal is built only from the caller's own context: a published
 * brief they own and a creator the directory recommended (company), a
 * collaboration they are party to (either side), or an official headline
 * already stored for their tags (creator). The wording is a fixed template in
 * the person's language; no figure appears that is not in the data, because
 * the only values interpolated are titles, names, a source and a date. The
 * result still passes through `allowedProposals`, so the same scope checks
 * and masking apply as for a model's proposal. Nothing is executed: the
 * person edits, presses the button and confirms, exactly as before.
 */

export type FallbackInput = {
  role: Role;
  locale: GLocale;
  intents: readonly Intent[];
  scope: ProposalScope;
  /** Company: its briefs (only published ones can carry an invitation). */
  briefs?: readonly { id: string; title: string; status: string }[];
  /** Company: directory recommendations, best first. */
  recommendations?: readonly { creator_id: string; full_name: string }[];
  collaborations?: readonly Pick<CollabSummary, "id" | "title" | "next">[];
  /** Creator: stored official headlines for their tags. */
  news?: readonly { title: string; url: string; published_at: string; source: string }[];
  /** Company: the brief as understood from the form and the message, and the message itself. */
  brief?: {
    categories: readonly string[];
    platforms: readonly string[];
    countries: readonly string[];
    maxBudgetUsd: number | null;
  };
  message?: string;
  /** Creator: their own niche and connected platforms, for a ready content plan. */
  creatorCategories?: readonly string[];
  creatorPlatforms?: readonly string[];
  /** Either side: the deal room on the current page, party-checked by the loader. */
  dealRoom?: DealRoomBrief;
};

type Templates = {
  briefTitle: string;
  invite: (name: string, brief: string) => string;
  checkIn: (title: string) => string;
  ideaBody: (headline: string, source: string, date: string, url: string) => string;
  /** Deal room follow-ups. The bracketed part is for the user to fill in; nothing is invented. */
  answerQuestion: string;
  followUp: string;
  /** A weekly content plan built only from the creator's own niche and platforms. */
  planTitle: string;
  plan: (niche: string, platforms: string) => string;
};

const PLAN_DAYS = {
  en: ["Idea video: one problem your audience has in {n}, and your answer", "Short clip: the strongest 30 seconds of that video, as a teaser", "Community post: ask your audience which part they want in depth", "Deep dive: the part they chose, with one clear takeaway", "Recap and call to action: what to do next"],
  ar: ["فيديو الفكرة: مشكلة واحدة يعاني منها جمهورك في {n} وإجابتك عنها", "مقطع قصير: أقوى ٣٠ ثانية من الفيديو كتشويقة", "منشور تفاعلي: اسأل جمهورك أي جزء يريدون شرحه بالتفصيل", "فيديو معمّق: الجزء الذي اختاروه مع خلاصة واحدة واضحة", "ملخص ودعوة لاتخاذ إجراء: ماذا يفعلون بعد ذلك"],
  fr: ["Vidéo idée : un problème de votre audience en {n} et votre réponse", "Court extrait : les 30 meilleures secondes, en teaser", "Publication communautaire : demandez quelle partie approfondir", "Vidéo approfondie : la partie choisie, avec un point clé", "Récap et appel à l'action : la suite"],
  es: ["Video de la idea: un problema de tu audiencia en {n} y tu respuesta", "Clip corto: los mejores 30 segundos, como adelanto", "Publicación para la comunidad: pregunta qué parte quieren a fondo", "Video a fondo: la parte elegida, con una conclusión clara", "Resumen y llamada a la acción: qué hacer después"],
  de: ["Ideen-Video: ein Problem deines Publikums bei {n} und deine Antwort", "Kurzclip: die stärksten 30 Sekunden als Teaser", "Community-Beitrag: frage, welchen Teil sie vertieft sehen wollen", "Vertiefung: der gewählte Teil mit einer klaren Erkenntnis", "Rückblick und Handlungsaufforderung: wie es weitergeht"],
} as const;
const PLAN_LABELS = {
  en: { head: "Weekly content plan", day: "Day", on: "Platforms" },
  ar: { head: "خطة محتوى أسبوعية", day: "اليوم", on: "المنصات" },
  fr: { head: "Plan de contenu hebdomadaire", day: "Jour", on: "Plateformes" },
  es: { head: "Plan de contenido semanal", day: "Día", on: "Plataformas" },
  de: { head: "Wöchentlicher Inhaltsplan", day: "Tag", on: "Plattformen" },
} as const;

function buildPlan(locale: GLocale, niche: string, platforms: string): string {
  const l = PLAN_LABELS[locale] ?? PLAN_LABELS.en;
  const days = PLAN_DAYS[locale] ?? PLAN_DAYS.en;
  const lines = days.map((d, i) => `${l.day} ${i + 1}: ${d.replace("{n}", niche)}`);
  return `${l.head}\n${l.on}: ${platforms}\n\n${lines.join("\n")}`;
}

const T: Record<GLocale, Templates> = {
  en: {
    briefTitle: "Campaign brief (draft from G)",
    invite: (n, b) => `Hi ${n}, we think you'd be a great fit for our brief "${b}". The scope, timeline and budget are in the brief. Would you like to take a look?`,
    checkIn: (t) => `Hi, checking in on "${t}". Is there anything you need from me to move this forward?`,
    ideaBody: (h, s, d, u) => `Based on an official update: ${h}\nSource: ${s}, ${d}\n${u}\n\nAngle: explain what changed and what it means for your audience.`,
    answerQuestion: "Hi, thanks for your message. On your question: [your answer]. Let me know if anything else is open on your side.",
    followUp: "Hi, following up on our conversation here. Could you confirm the next step on your side?",
    planTitle: "Weekly content plan (draft from G)",
    plan: (n, pl) => buildPlan("en", n, pl),
  },
  ar: {
    briefTitle: "موجز حملة (مسودة من G)",
    invite: (n, b) => `مرحبًا ${n}، نرى أنك مناسب جدًا لموجز حملتنا "${b}". النطاق والجدول الزمني والميزانية مذكورة في الموجز. هل تود الاطلاع عليه؟`,
    checkIn: (t) => `مرحبًا، أتابع بخصوص "${t}". هل تحتاج إلى أي شيء مني للمضي قدمًا؟`,
    ideaBody: (h, s, d, u) => `مستوحاة من تحديث رسمي: ${h}\nالمصدر: ${s}، ${d}\n${u}\n\nالزاوية: اشرح ما الذي تغيّر وما يعنيه لجمهورك.`,
    answerQuestion: "مرحبًا، شكرًا على رسالتك. بخصوص سؤالك: [إجابتك]. أخبرني إن كان هناك أي شيء آخر معلّق من جهتك.",
    followUp: "مرحبًا، أتابع محادثتنا هنا. هل يمكنك تأكيد الخطوة التالية من جهتك؟",
    planTitle: "خطة محتوى أسبوعية (مسودة من G)",
    plan: (n, pl) => buildPlan("ar", n, pl),
  },
  fr: {
    briefTitle: "Brief de campagne (brouillon de G)",
    invite: (n, b) => `Bonjour ${n}, nous pensons que vous correspondez très bien à notre brief « ${b} ». Le périmètre, le calendrier et le budget figurent dans le brief. Souhaitez-vous y jeter un œil ?`,
    checkIn: (t) => `Bonjour, je fais le point sur « ${t} ». Avez-vous besoin de quelque chose de ma part pour avancer ?`,
    ideaBody: (h, s, d, u) => `D'après une annonce officielle : ${h}\nSource : ${s}, ${d}\n${u}\n\nAngle : expliquez ce qui a changé et ce que cela signifie pour votre audience.`,
    answerQuestion: "Bonjour, merci pour votre message. Concernant votre question : [votre réponse]. Dites-moi si autre chose reste en suspens de votre côté.",
    followUp: "Bonjour, je fais suite à notre échange ici. Pouvez-vous confirmer la prochaine étape de votre côté ?",
    planTitle: "Plan de contenu hebdomadaire (brouillon de G)",
    plan: (n, pl) => buildPlan("fr", n, pl),
  },
  es: {
    briefTitle: "Brief de campaña (borrador de G)",
    invite: (n, b) => `Hola ${n}, creemos que encajas muy bien con nuestro brief "${b}". El alcance, los plazos y el presupuesto están en el brief. ¿Te gustaría verlo?`,
    checkIn: (t) => `Hola, hago seguimiento de "${t}". ¿Necesitas algo de mi parte para avanzar?`,
    ideaBody: (h, s, d, u) => `Basado en una actualización oficial: ${h}\nFuente: ${s}, ${d}\n${u}\n\nEnfoque: explica qué cambió y qué significa para tu audiencia.`,
    answerQuestion: "Hola, gracias por tu mensaje. Sobre tu pregunta: [tu respuesta]. Avísame si queda algo pendiente por tu parte.",
    followUp: "Hola, hago seguimiento de nuestra conversación aquí. ¿Puedes confirmar el siguiente paso por tu parte?",
    planTitle: "Plan de contenido semanal (borrador de G)",
    plan: (n, pl) => buildPlan("es", n, pl),
  },
  de: {
    briefTitle: "Kampagnen-Briefing (Entwurf von G)",
    invite: (n, b) => `Hallo ${n}, wir glauben, dass du sehr gut zu unserem Briefing „${b}“ passt. Umfang, Zeitplan und Budget stehen im Briefing. Möchtest du es dir ansehen?`,
    checkIn: (t) => `Hallo, ich melde mich wegen „${t}“. Brauchst du noch etwas von mir, um weiterzumachen?`,
    ideaBody: (h, s, d, u) => `Basierend auf einer offiziellen Meldung: ${h}\nQuelle: ${s}, ${d}\n${u}\n\nAnsatz: Erkläre, was sich geändert hat und was das für dein Publikum bedeutet.`,
    answerQuestion: "Hallo, danke für deine Nachricht. Zu deiner Frage: [deine Antwort]. Sag Bescheid, falls bei dir noch etwas offen ist.",
    followUp: "Hallo, ich knüpfe an unser Gespräch hier an. Kannst du den nächsten Schritt auf deiner Seite bestätigen?",
    planTitle: "Wöchentlicher Inhaltsplan (Entwurf von G)",
    plan: (n, pl) => buildPlan("de", n, pl),
  },
};

/** Steps where the other party is the one to act, so a polite check-in fits. */
const WAITING: readonly NextStep[] = ["wait_for_other_side", "wait_for_review", "wait_for_submission"];

export function fallbackProposals(input: FallbackInput): GProposal[] {
  const { role, intents, scope } = input;
  if (role === "admin") return [];
  const tpl = T[input.locale] ?? T.en;
  const candidates: Record<string, unknown>[] = [];

  if (role === "company" && intents.some((i) => i === "recommend" || i === "brief" || i === "help")) {
    const brief = (input.briefs ?? []).find((b) => b.status === "published" && scope.publishedBriefIds.has(b.id));
    if (brief) {
      const pick = (input.recommendations ?? []).find(
        (r) => scope.creatorIds.has(r.creator_id) && !scope.invited.has(`${brief.id}:${r.creator_id}`),
      );
      if (pick) {
        candidates.push({
          type: "invitation",
          brief_id: brief.id,
          creator_id: pick.creator_id,
          message: tpl.invite(pick.full_name.split(" ")[0] || pick.full_name, brief.title),
        });
      }
    }
  }

  // A company describing a campaign: a draft brief built from its own words and
  // the criteria understood from them. The description is the message itself;
  // nothing is added that the company did not say.
  if (role === "company" && intents.includes("brief") && input.brief && (input.message ?? "").trim().length >= 10) {
    const b = input.brief;
    if (b.categories.length || b.platforms.length || b.countries.length || b.maxBudgetUsd !== null) {
      candidates.push({
        type: "brief_draft",
        title: tpl.briefTitle,
        description: (input.message ?? "").trim(),
        platforms: [...b.platforms],
        categories: [...b.categories],
        target_countries: [...b.countries],
        budget_min_usd: null,
        budget_max_usd: b.maxBudgetUsd,
      });
    }
  }

  if (role === "creator" && intents.includes("content")) {
    const niche = (input.creatorCategories ?? []).map((c) => c.replace(/[_-]/g, " ")).join(", ");
    const platforms = (input.creatorPlatforms ?? []).join(", ");
    if (niche || platforms) {
      candidates.push({ type: "content_draft", kind: "idea", title: tpl.planTitle, body: tpl.plan(niche || platforms, platforms || niche) });
    }
    const item = (input.news ?? [])[0];
    if (item && item.title.trim()) {
      candidates.push({
        type: "content_draft",
        kind: "idea",
        title: item.title.slice(0, 160),
        body: tpl.ideaBody(item.title, item.source, item.published_at.slice(0, 10), item.url),
      });
    }
  }

  if (intents.includes("collab")) {
    const waiting = (input.collaborations ?? []).find((c) => WAITING.includes(c.next) && c.title.trim());
    if (waiting) candidates.push({ type: "message_draft", collaboration_id: waiting.id, text: tpl.checkIn(waiting.title) });
  }

  // On a deal room: a follow-up the user copies and finishes. It answers the
  // other side's open question if there is one; otherwise it asks for the
  // next step. Only while the room is still being worked on.
  const room = input.dealRoom;
  if (room && intents.includes("dealroom") && !["paid"].includes(room.deal.status) && room.terms?.collaboration_status !== "completed" && room.terms?.collaboration_status !== "cancelled") {
    const text = room.openQuestions.length ? tpl.answerQuestion : tpl.followUp;
    candidates.unshift(room.terms ? { type: "message_draft", collaboration_id: room.terms.collaboration_id, text } : { type: "message_draft", deal_id: room.deal.id, text });
  }

  return allowedProposals(candidates, scope);
}
