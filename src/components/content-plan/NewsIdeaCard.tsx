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
 *
 * The news shows as a card: the article's own share picture (by link, from
 * the publisher, no referrer), its source and date, the headline, G's two
 * lines on what it says, and a link to read it at the source. A picture that
 * is missing or will not load gives way to a plain panel with the source's
 * name, never a picture from anywhere else.
 */

/** The article's picture, or a plain panel with the source's name. */
function NewsPicture({ src, publisher, caption }: { src: string | null; publisher: string; caption: string }) {
  const [failed, setFailed] = useState(false);
  const show = !!src && !failed;
  return (
    <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden bg-surface-hover sm:aspect-auto sm:w-56 sm:min-h-40">
      {show ? (
        // eslint-disable-next-line @next/next/no-img-element -- the publisher's own share picture, loaded by link from any https host
        <img
          src={src}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-brand-green/25 via-transparent to-forest/30 p-4 text-center">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-8 w-8 text-fg-muted" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 5h13a2 2 0 0 1 2 2v12H6a2 2 0 0 1-2-2V5Z" />
            <path d="M19 9h1a1 1 0 0 1 1 1v8a1 1 0 0 1-2 0" />
            <path d="M8 9h7M8 13h7M8 17h4" />
          </svg>
          <span className="text-xs font-semibold text-fg-muted" dir="auto">{publisher}</span>
        </div>
      )}
      {show ? <span className="absolute bottom-0 start-0 rounded-se-lg bg-black/55 px-2 py-0.5 text-[10px] text-white" dir="auto">{caption}</span> : null}
    </div>
  );
}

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
              <article className="mt-3 overflow-hidden rounded-2xl border border-line bg-surface-hover/40 sm:flex">
                <NewsPicture src={view.suggestion.image_url} publisher={view.suggestion.publisher ?? "GDELT"} caption={c.pictureFrom(view.suggestion.publisher ?? "GDELT")} />
                <div className="min-w-0 flex-1 p-4">
                  <p className="text-xs text-fg-muted">
                    {view.suggestion.publisher ?? "GDELT"}
                    {view.suggestion.published_at ? ` · ${df.format(new Date(view.suggestion.published_at))}` : ""}
                  </p>
                  <h3 className="mt-1 text-base font-semibold leading-snug text-fg" dir="auto">{view.suggestion.headline}</h3>
                  {view.suggestion.summary ? (
                    <p className="mt-2 text-sm leading-relaxed text-fg-muted" dir="auto">{view.suggestion.summary}</p>
                  ) : null}
                  <a
                    href={view.suggestion.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-block text-sm font-semibold text-accent underline underline-offset-2"
                  >
                    {c.readAt(view.suggestion.publisher ?? "GDELT")}
                  </a>
                </div>
              </article>

              <p className="mt-4 text-xs font-semibold text-fg-muted">{c.videoLabel}</p>
              <h4 className="mt-1 text-lg font-semibold text-fg" dir="auto">{view.suggestion.title}</h4>
              <p className="mt-1 text-sm text-fg-muted" dir="auto">{view.suggestion.idea}</p>

              <div className="mt-3 rounded-2xl border border-line p-3">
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
