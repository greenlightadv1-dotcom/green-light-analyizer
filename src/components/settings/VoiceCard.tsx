"use client";

import { useRef, useState, useTransition } from "react";
import { useTranslation } from "@/components/LocaleProvider";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { VOICE_COPY, voiceLang } from "@/lib/style/voice-copy";
import { VOICE_LIMITS, emptyVoice, isEmptyVoice, type CreatorVoice } from "@/lib/style/voice";
import { openingAudio } from "@/lib/style/opening-audio";
import type { SavedVoice, VoiceSampleRow } from "@/lib/style/voice-server";
import { deleteMyVoice, deleteMyVoiceSample, learnMyVoice, saveMyVoice } from "@/app/(app)/settings/voice-actions";

/**
 * Settings → Your voice in videos (0066, CLAUDE.md §52). The creator ticks the
 * consent box and picks 3 to 5 of their videos; each video's first 90 seconds
 * of sound is taken in the browser (the video is never uploaded) and sent to
 * be transcribed. Then "Learn my style" has G describe how they talk, with
 * three real openings kept as examples; they can edit or delete it all.
 * `initial` is undefined before 0066 is applied.
 */

type FileState = { name: string; status: "reading" | "sending" | "done" | "error"; error?: string };

const TEXT_KEYS = ["hook_type", "dialect", "pacing", "humor", "ending", "cta"] as const;
const LIST_KEYS = ["opening_lines", "slang", "segments"] as const;
const ORDER = ["hook_type", "opening_lines", "dialect", "slang", "pacing", "humor", "segments", "ending", "cta"] as const;

const CONTROL =
  "w-full rounded-control border border-line-strong bg-surface px-3.5 py-2 text-sm text-fg placeholder:text-fg-subtle transition focus:border-forest focus:ring-3 focus:ring-brand-green/30 focus:outline-none dark:focus:border-brand-green";

type Draft = Record<(typeof ORDER)[number], string>;
const toDraft = (v: CreatorVoice): Draft => {
  const d = {} as Draft;
  for (const k of TEXT_KEYS) d[k] = v[k];
  for (const k of LIST_KEYS) d[k] = v[k].join("\n");
  return d;
};

export function VoiceCard({ initial }: { initial: { voice: SavedVoice | null; samples: VoiceSampleRow[] } | undefined }) {
  const { locale } = useTranslation();
  const c = VOICE_COPY[voiceLang(locale)];
  const [samples, setSamples] = useState<VoiceSampleRow[]>(initial?.samples ?? []);
  const [voice, setVoice] = useState<CreatorVoice | null>(initial?.voice?.voice ?? null);
  const [consent, setConsent] = useState(false);
  const [files, setFiles] = useState<FileState[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => toDraft(initial?.voice?.voice ?? emptyVoice()));
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  if (!initial) {
    return (
      <GlassPanel className="p-5">
        <h2 className="text-base font-semibold text-fg">{c.title}</h2>
        <p className="mt-1 text-sm text-fg-muted">{c.notReady}</p>
      </GlassPanel>
    );
  }

  const room = VOICE_LIMITS.samplesMax - samples.length;
  const busy = files.some((f) => f.status === "reading" || f.status === "sending");

  const setFile = (i: number, patch: Partial<FileState>) => setFiles((fs) => fs.map((f, j) => (j === i ? { ...f, ...patch } : f)));

  const onPick = async (list: FileList | null) => {
    setNotice(null);
    if (!list?.length) return;
    if (!consent) {
      setNotice(c.errors.no_consent);
      return;
    }
    const picked = Array.from(list).slice(0, room);
    const base = files.length;
    setFiles((fs) => [...fs, ...picked.map((f) => ({ name: f.name, status: "reading" as const }))]);
    // One at a time: decoding a video takes memory, and Groq's free tier counts requests.
    for (let k = 0; k < picked.length; k++) {
      const i = base + k;
      const audio = await openingAudio(picked[k], VOICE_LIMITS.seconds);
      if (!audio.ok) {
        setFile(i, { status: "error", error: c.errors[audio.reason] });
        continue;
      }
      setFile(i, { status: "sending" });
      const body = new FormData();
      body.append("audio", new File([audio.wav], "opening.wav", { type: "audio/wav" }));
      body.append("consent", "yes");
      body.append("label", picked[k].name.replace(/\.[a-z0-9]{2,5}$/i, "").slice(0, 120));
      try {
        const res = await fetch("/api/style/voice-sample", { method: "POST", body });
        const json = (await res.json().catch(() => ({}))) as { sample?: VoiceSampleRow; error?: string };
        if (!res.ok || !json.sample) {
          const key = (json.error ?? "failed") as keyof typeof c.errors;
          setFile(i, { status: "error", error: c.errors[key] ?? c.errors.failed });
          continue;
        }
        setSamples((s) => [...s, json.sample!]);
        setFile(i, { status: "done" });
      } catch {
        setFile(i, { status: "error", error: c.errors.failed });
      }
    }
    if (input.current) input.current.value = "";
  };

  const run = (fn: () => Promise<{ ok: boolean; reason?: string; voice?: CreatorVoice }>, after?: (voice?: CreatorVoice) => void) =>
    start(async () => {
      setNotice(null);
      const r = await fn();
      if (!r.ok) {
        setNotice(c.errors[(r.reason ?? "failed") as keyof typeof c.errors] ?? c.errors.failed);
        return;
      }
      after?.(r.voice);
    });

  const removeSample = (id: string) =>
    run(
      () => deleteMyVoiceSample(id),
      () => setSamples((s) => s.filter((x) => x.id !== id)),
    );

  const learn = () =>
    run(learnMyVoice, (v) => {
      if (v) {
        setVoice(v);
        setDraft(toDraft(v));
      }
    });

  const save = () => {
    const payload: Record<string, unknown> = { ...voice };
    for (const k of TEXT_KEYS) payload[k] = draft[k];
    for (const k of LIST_KEYS) payload[k] = draft[k].split("\n").map((x) => x.trim()).filter(Boolean);
    run(
      () => saveMyVoice(payload),
      (v) => {
        if (v) setVoice(v);
        setEditing(false);
        setNotice(c.saved);
      },
    );
  };

  const wipe = () =>
    run(deleteMyVoice, () => {
      setVoice(null);
      setSamples([]);
      setFiles([]);
      setConfirming(false);
      setNotice(c.deleted);
    });

  return (
    <GlassPanel className="p-5">
      <h2 className="text-base font-semibold text-fg">{c.title}</h2>
      <p className="mt-1 text-sm text-fg-muted">{c.intro}</p>

      {room > 0 ? (
        <div className="mt-4 space-y-3">
          <label className="flex items-start gap-2 text-sm text-fg">
            <input type="checkbox" className="mt-1 size-4 shrink-0 accent-[#62E823]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>{c.consent}</span>
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <input ref={input} type="file" accept="video/*,audio/*" multiple className="hidden" onChange={(e) => onPick(e.target.files)} />
            <Button fullWidth={false} disabled={!consent || busy || pending} onClick={() => input.current?.click()}>
              {c.pick}
            </Button>
            <span className="text-xs text-fg-muted">{c.pickHint(VOICE_LIMITS.samplesMin, VOICE_LIMITS.samplesMax)}</span>
          </div>
        </div>
      ) : null}

      {files.length ? (
        <ul className="mt-3 space-y-1 text-sm">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="flex flex-wrap gap-2">
              <span className="text-fg" dir="auto">{f.name}</span>
              <span className={f.status === "error" ? "text-danger" : "text-fg-muted"}>
                {f.status === "reading" ? c.reading : f.status === "sending" ? c.sending : f.status === "done" ? c.done : f.error}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {samples.length ? (
        <div className="mt-4">
          <p className="text-xs font-semibold text-fg">{c.samples(samples.length, VOICE_LIMITS.samplesMax)}</p>
          <ul className="mt-2 divide-y divide-line rounded-2xl border border-line">
            {samples.map((s) => (
              <li key={s.id} className="flex items-start gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-fg" dir="auto">{s.label || "—"}</p>
                  <p className="line-clamp-2 text-xs text-fg-muted" dir="auto">{s.preview}</p>
                </div>
                <button type="button" disabled={pending} onClick={() => removeSample(s.id)} className="shrink-0 text-xs font-semibold text-fg-muted underline underline-offset-2">
                  {c.remove}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button fullWidth={false} variant={voice ? "outline" : "primary"} disabled={pending || busy || samples.length < VOICE_LIMITS.samplesMin} onClick={learn}>
          {pending && !editing ? c.learning : c.learn}
        </Button>
        {samples.length < VOICE_LIMITS.samplesMin ? <span className="text-xs text-fg-muted">{c.needMore(VOICE_LIMITS.samplesMin - samples.length)}</span> : null}
      </div>

      {voice && !isEmptyVoice(voice) ? (
        <div className="mt-5 rounded-2xl border border-line p-4">
          <p className="text-sm text-fg-muted">{c.learnt}</p>
          {editing ? (
            <div className="mt-3 space-y-3">
              {ORDER.map((k) => (
                <label key={k} className="block">
                  <span className="text-xs font-semibold text-fg">{c.fields[k]}</span>
                  {(LIST_KEYS as readonly string[]).includes(k) ? (
                    <textarea dir="auto" rows={3} className={`${CONTROL} mt-1`} placeholder={c.listHint} value={draft[k]} onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))} />
                  ) : (
                    <input dir="auto" className={`${CONTROL} mt-1 h-11`} value={draft[k]} onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))} />
                  )}
                </label>
              ))}
              <div className="flex gap-2">
                <Button fullWidth={false} disabled={pending} onClick={save}>{c.save}</Button>
                <Button fullWidth={false} variant="outline" disabled={pending} onClick={() => { setDraft(toDraft(voice)); setEditing(false); }}>{c.cancel}</Button>
              </div>
            </div>
          ) : (
            <>
              <dl className="mt-3 space-y-2 text-sm">
                {ORDER.map((k) => {
                  const v = voice[k];
                  const text = Array.isArray(v) ? v.join(" · ") : v;
                  return text ? (
                    <div key={k}>
                      <dt className="text-xs font-semibold text-fg">{c.fields[k]}</dt>
                      <dd className="text-fg" dir="auto">{text}</dd>
                    </div>
                  ) : null;
                })}
              </dl>
              {voice.examples.length ? (
                <div className="mt-3">
                  <p className="text-xs font-semibold text-fg">{c.examples}</p>
                  <ul className="mt-1 space-y-2">
                    {voice.examples.map((e, i) => (
                      <li key={i} className="rounded-xl bg-surface-hover/50 p-2 text-xs leading-relaxed text-fg" dir="auto">{e}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button fullWidth={false} variant="outline" disabled={pending} onClick={() => { setDraft(toDraft(voice)); setEditing(true); }}>{c.edit}</Button>
              </div>
            </>
          )}
        </div>
      ) : null}

      {voice || samples.length ? (
        <button type="button" disabled={pending} onClick={() => setConfirming(true)} className="mt-4 text-xs font-semibold text-danger underline underline-offset-2">
          {c.deleteAll}
        </button>
      ) : null}
      {notice ? <p className="mt-2 text-sm text-fg-muted" role="status">{notice}</p> : null}
      <ConfirmDialog open={confirming} title={c.deleteAll} body={c.confirmDelete} confirmLabel={c.deleteAll} tone="danger" pending={pending} onConfirm={wipe} onCancel={() => setConfirming(false)} />
    </GlassPanel>
  );
}
