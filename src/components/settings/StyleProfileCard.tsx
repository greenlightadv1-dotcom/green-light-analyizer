"use client";

import { useState, useTransition } from "react";
import { useTranslation } from "@/components/LocaleProvider";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { deleteMyStyle, saveMyStyle } from "@/app/(app)/settings/style-actions";
import { LIST_FIELDS, TEXT_FIELDS, emptyStyle, isEmptyStyle, type CreatorStyle } from "@/lib/style/profile";
import type { SavedStyle } from "@/lib/style/server";

/**
 * Settings → My content style (§47): the creator sees the style profile they
 * or Claude saved, edits it (lists one per line) or deletes it. `saved` is
 * undefined when migration 0064 is not applied, which reads as "not switched
 * on yet"; null when nothing is saved. Creators only (SettingsView decides).
 */
type Notice = "saved" | "savedDropped" | "removed" | "failed" | "emptyInput" | "limited" | "unavailable";

const TEXT_KEYS = Object.keys(TEXT_FIELDS) as (keyof typeof TEXT_FIELDS)[];
const LIST_KEYS = Object.keys(LIST_FIELDS) as (keyof typeof LIST_FIELDS)[];
const ORDER: (keyof CreatorStyle)[] = [
  "tone",
  "audience",
  "language",
  "dialect",
  "content_types",
  "topics",
  "avoid",
  "posting_times",
  "title_style",
  "signature",
  "sponsorship_fit",
  "notes",
];

const CONTROL =
  "w-full rounded-control border border-line-strong bg-surface px-3.5 text-sm text-fg placeholder:text-fg-subtle transition focus:border-forest focus:ring-3 focus:ring-brand-green/30 focus:outline-none dark:focus:border-brand-green";

type Draft = Record<keyof CreatorStyle, string>;

function toDraft(style: CreatorStyle): Draft {
  const draft = {} as Draft;
  for (const k of TEXT_KEYS) draft[k] = style[k];
  for (const k of LIST_KEYS) draft[k] = style[k].join("\n");
  return draft;
}

export function StyleProfileCard({ saved, demo = false }: { saved: SavedStyle | null | undefined; demo?: boolean }) {
  const { t, locale } = useTranslation();
  const [current, setCurrent] = useState(saved);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => toDraft(saved?.style ?? emptyStyle()));
  const [notice, setNotice] = useState<{ kind: Notice; fields?: string } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const date = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
  const label = (k: keyof CreatorStyle) => t(`claudeConnector.style.fields.${k}`);

  const open = () => {
    setDraft(toDraft(current?.style ?? emptyStyle()));
    setNotice(null);
    setEditing(true);
  };

  const save = () =>
    start(async () => {
      setNotice(null);
      if (demo) {
        setEditing(false);
        setNotice({ kind: "saved" });
        return;
      }
      const result = await saveMyStyle(draft);
      if (!result.ok) {
        const kind: Notice = result.reason === "empty" ? "emptyInput" : result.reason === "limited" ? "limited" : result.reason === "not_ready" ? "unavailable" : "failed";
        setNotice({ kind });
        return;
      }
      setCurrent({ style: result.style, source: "manual", savedAt: new Date().toISOString() });
      setEditing(false);
      setNotice(result.dropped.length ? { kind: "savedDropped", fields: result.dropped.map(label).join(locale === "ar" ? "، " : ", ") } : { kind: "saved" });
    });

  const remove = () =>
    start(async () => {
      const result = demo ? { ok: true } : await deleteMyStyle();
      setConfirming(false);
      if (result.ok) {
        setCurrent(null);
        setEditing(false);
        setNotice({ kind: "removed" });
      } else setNotice({ kind: "failed" });
    });

  const style = current?.style;
  const hasStyle = !!style && !isEmptyStyle(style);

  return (
    <GlassPanel className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <h2 className="text-lg font-semibold text-fg">{t("claudeConnector.style.title")}</h2>
          <p className="mt-1 text-sm text-fg-muted">{t("claudeConnector.style.body")}</p>
        </div>
        {current !== undefined && !editing ? (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" fullWidth={false} disabled={pending} onClick={open}>
              {t(hasStyle ? "claudeConnector.style.edit" : "claudeConnector.style.write")}
            </Button>
            {hasStyle ? (
              <Button type="button" variant="outline" fullWidth={false} disabled={pending} onClick={() => setConfirming(true)}>
                {t("claudeConnector.style.remove")}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {notice ? (
        <div className="mt-4" role="status">
          <Alert tone={notice.kind === "failed" || notice.kind === "limited" || notice.kind === "emptyInput" ? "error" : "info"}>
            {t(`claudeConnector.style.${notice.kind}`, { fields: notice.fields ?? "" })}
          </Alert>
        </div>
      ) : null}

      {current === undefined ? (
        <p className="mt-4 text-sm text-fg-muted">{t("claudeConnector.style.unavailable")}</p>
      ) : editing ? (
        <form
          className="mt-4 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <p className="text-xs text-fg-muted">{t("claudeConnector.style.contentOnly")}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {ORDER.map((k) => {
              const isList = k in LIST_FIELDS;
              const id = `style-${k}`;
              const max = isList ? undefined : TEXT_FIELDS[k as keyof typeof TEXT_FIELDS];
              const long = isList || (max ?? 0) > 120;
              return (
                <div key={k} className={long ? "space-y-1.5 sm:col-span-2" : "space-y-1.5"}>
                  <label htmlFor={id} className="block text-sm font-medium text-fg-secondary">
                    {label(k)}
                  </label>
                  {long ? (
                    <textarea
                      id={id}
                      dir="auto"
                      rows={isList ? 3 : 2}
                      maxLength={isList ? 2000 : max}
                      value={draft[k]}
                      aria-describedby={isList ? `${id}-hint` : undefined}
                      onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))}
                      className={`${CONTROL} min-h-20 py-2`}
                    />
                  ) : (
                    <input
                      id={id}
                      dir="auto"
                      maxLength={max}
                      value={draft[k]}
                      onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))}
                      className={`${CONTROL} h-11`}
                    />
                  )}
                  {isList ? (
                    <p id={`${id}-hint`} className="text-xs text-fg-muted">
                      {t("claudeConnector.style.listHint")}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" fullWidth={false} disabled={pending}>
              {pending ? t("claudeConnector.style.working") : t("claudeConnector.style.save")}
            </Button>
            <Button type="button" variant="outline" fullWidth={false} disabled={pending} onClick={() => setEditing(false)}>
              {t("claudeConnector.style.cancel")}
            </Button>
          </div>
        </form>
      ) : hasStyle && style ? (
        <div className="mt-4 space-y-3">
          <p className="text-xs text-fg-muted">
            {t(current?.source === "claude" ? "claudeConnector.style.byClaude" : "claudeConnector.style.byYou", { date: date(current!.savedAt) })}
          </p>
          <dl className="grid gap-3 sm:grid-cols-2">
            {ORDER.map((k) => {
              const v = style[k];
              const text = Array.isArray(v) ? v.join("، ") : v;
              if (!text) return null;
              return (
                <div key={k} className="rounded-control border border-line bg-surface-soft p-3">
                  <dt className="text-xs font-semibold text-fg-secondary">{label(k)}</dt>
                  <dd className="mt-1 text-sm text-fg" dir="auto">
                    {Array.isArray(v) ? (
                      <ul className="list-disc space-y-0.5 ps-5">
                        {v.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      v
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      ) : (
        <p className="mt-4 text-sm text-fg-muted">{t("claudeConnector.style.empty")}</p>
      )}

      <ConfirmDialog
        open={confirming}
        onCancel={() => setConfirming(false)}
        onConfirm={remove}
        title={t("claudeConnector.style.confirmTitle")}
        body={t("claudeConnector.style.confirmBody")}
        confirmLabel={t("claudeConnector.style.remove")}
        tone="danger"
        pending={pending}
      />
    </GlassPanel>
  );
}
