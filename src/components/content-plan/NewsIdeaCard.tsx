"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "@/components/LocaleProvider";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { Button } from "@/components/ui/Button";
import { GLamp } from "@/components/g/GLamp";
import { GdeltCredit } from "@/components/content/GdeltCredit";
import { NEWS_COPY, newsLang } from "@/lib/news/copy";
import type { NewsCardState, NewsSuggestion } from "@/lib/news/suggestions";
import { answerNewsSuggestion, generateNewsSuggestion } from "@/app/(app)/content-plan/news-actions";

/**
 * G's "video from today's news" (CLAUDE.md §51), at the top of the Content
 * Plan. One headline from the creator's own niches, the video G wrote from it
 * in the channel's style, and two answers: add it to the plan (nearest free
 * day) or not interested (gone for good). When nothing was offered in the
 * last 20 hours, the card asks G for one as it opens.
 */

type View =
  | { kind: "ready"; suggestion: NewsSuggestion }
  | { kind: "working" }
  | { kind: "message"; text: string; tone?: "done" }
  | { kind: "no_profile" }
  | { kind: "hidden" };

function initialView(state: NewsCardState): View {
  if (state.kind === "ready") return { kind: "ready", suggestion: state.suggestion };
  if (state.kind === "no_profile") return { kind: "no_profile" };
  if (state.kind === "can_generate") return { kind: "working" };
  if (state.kind === "done_today") return { kind: "message", text: "" };
  return { kind: "hidden" };
}

export function NewsIdeaCard({ state }: { state: NewsCardState }) {
  const { locale } = useTranslation();
  const c = NEWS_COPY[newsLang(locale)].card;
  const router = useRouter();
  const [view, setView] = useState<View>(() => initialView(state));
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const asked = useRef(false);
  const df = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });

  useEffect(() => {
    if (state.kind !== "can_generate" || asked.current) return;
    asked.current = true;
    generateNewsSuggestion().then(
      (r) => setView(r.ok ? { kind: "ready", suggestion: r.suggestion } : { kind: "message", text: c.errors[r.reason] }),
      () => setView({ kind: "message", text: c.errors.ai_unavailable }),
    );
  }, [state.kind, c]);

  if (view.kind === "hidden") return null;

  const answer = (id: string, a: "accept" | "decline") =>
    start(async () => {
      setBusy(a);
      setError(null);
      const r = await answerNewsSuggestion(id, a);
      setBusy(null);
      if (!r.ok) {
        if (r.reason === "not_found") setView({ kind: "message", text: c.errors.not_found });
        else setError(c.errors[r.reason]);
        return;
      }
      setView({ kind: "message", text: a === "accept" && r.planDate ? c.added(df.format(new Date(`${r.planDate}T12:00:00Z`))) : c.declined, tone: "done" });
      router.refresh();
    });

  return (
    <GlassPanel className="mb-4 p-5" aria-live="polite">
      <div className="flex items-start gap-3">
        <div className="shrink-0">
          <GLamp size={40} state={view.kind === "working" ? "thinking" : "happy"} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">{c.label}</p>

          {view.kind === "working" ? <p className="mt-2 text-sm text-fg-muted">{c.working}</p> : null}

          {view.kind === "no_profile" ? (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <p className="text-sm text-fg-muted">{c.noProfile}</p>
              <Link href="/media-kit" className="text-sm font-semibold text-accent underline underline-offset-2">
                {c.connect}
              </Link>
            </div>
          ) : null}

          {view.kind === "message" ? <p className="mt-2 text-sm text-fg-muted">{view.text || c.doneToday}</p> : null}

          {view.kind === "ready" ? (
            <>
              <h3 className="mt-2 text-lg font-semibold text-fg" dir="auto">{view.suggestion.title}</h3>
              <p className="mt-1 text-sm text-fg-muted" dir="auto">{view.suggestion.idea}</p>

              <div className="mt-3 rounded-2xl border border-line bg-surface-hover/40 p-3">
                <p className="text-xs text-fg-muted">{c.from}</p>
                <a href={view.suggestion.url} target="_blank" rel="noopener noreferrer" dir="auto" className="mt-0.5 block text-sm font-medium text-fg underline-offset-2 hover:underline">
                  {view.suggestion.headline}
                </a>
                <p className="mt-0.5 text-xs text-fg-muted">
                  {view.suggestion.publisher ?? "GDELT"}
                  {view.suggestion.published_at ? ` · ${df.format(new Date(view.suggestion.published_at))}` : ""}
                </p>
              </div>

              <div className="mt-3">
                <p className="text-xs font-semibold text-fg">{c.hook}</p>
                <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-fg" dir="auto">{view.suggestion.hook}</p>
              </div>

              {open ? (
                <div className="mt-3">
                  <p className="text-xs font-semibold text-fg">{c.script}</p>
                  <p className="mt-1 max-h-96 overflow-y-auto whitespace-pre-line text-sm leading-relaxed text-fg" dir="auto">{view.suggestion.script}</p>
                </div>
              ) : null}
              <button type="button" onClick={() => setOpen((o) => !o)} className="mt-2 text-sm font-semibold text-accent underline underline-offset-2">
                {open ? c.hideFull : c.readFull}
              </button>

              <div className="mt-4 flex flex-wrap gap-2">
                <Button fullWidth={false} disabled={pending} onClick={() => answer(view.suggestion.id, "accept")}>
                  {busy === "accept" ? c.adding : c.add}
                </Button>
                <Button fullWidth={false} variant="outline" disabled={pending} onClick={() => answer(view.suggestion.id, "decline")}>
                  {busy === "decline" ? c.declining : c.decline}
                </Button>
              </div>

              {error ? <p className="mt-2 text-sm text-danger" role="alert">{error}</p> : null}
              <p className="mt-3 text-xs text-fg-muted">{c.aiNote}</p>
              <GdeltCredit className="mt-1" />
            </>
          ) : null}
        </div>
      </div>
    </GlassPanel>
  );
}
