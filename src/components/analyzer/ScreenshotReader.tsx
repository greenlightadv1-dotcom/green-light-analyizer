"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "@/components/LocaleProvider";
import { firstEmail } from "@/lib/ocr/arabic-order";

type Status = "idle" | "loading" | "reading" | "done" | "empty" | "error" | "tooBig";

const MESSAGE_KEY: Record<Exclude<Status, "idle">, string> = {
  loading: "analyzer.ocrLoading",
  reading: "analyzer.ocrReading",
  done: "analyzer.ocrDone",
  empty: "analyzer.ocrEmpty",
  error: "analyzer.ocrError",
  tooBig: "analyzer.ocrTooBig",
};

/** Sets an uncontrolled field's value the way typing would, so React and the form see it. */
function setFieldValue(field: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(field, value);
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

/**
 * "Read a screenshot" for the analyzer: pick or paste a picture of an offer,
 * and its text lands in the offer box (and the sender's address in "Who sent
 * it", when that box is empty and the picture shows one). The reading happens
 * in this browser (lib/ocr/read-image.ts); the picture is never uploaded.
 *
 * Wired to the form by id, so the form itself stays uncontrolled.
 */
export function ScreenshotReader({
  textareaId,
  emailId,
}: {
  textareaId: string;
  emailId: string;
}) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>("idle");
  const busy = status === "loading" || status === "reading";

  const read = useCallback(
    async (file: Blob) => {
      if (busy) return;
      const { MAX_IMAGE_BYTES, readImageText } = await import("@/lib/ocr/read-image");
      if (file.size > MAX_IMAGE_BYTES) {
        setStatus("tooBig");
        return;
      }
      setStatus("loading");
      try {
        const text = await readImageText(file, (stage) => setStatus(stage));
        if (!text) {
          setStatus("empty");
          return;
        }
        const area = document.getElementById(textareaId);
        if (area instanceof HTMLTextAreaElement) {
          const before = area.value.trim();
          setFieldValue(area, before ? `${before}\n\n${text}` : text);
          area.focus();
        }
        const email = document.getElementById(emailId);
        const found = firstEmail(text);
        if (found && email instanceof HTMLInputElement && !email.value.trim()) {
          setFieldValue(email, found);
        }
        setStatus("done");
      } catch (error) {
        setStatus(error instanceof Error && error.message === "ocr_too_big" ? "tooBig" : "error");
      }
    },
    [busy, emailId, textareaId],
  );

  // A screenshot pasted into the offer box is read the same way. Text pastes
  // are left to the browser.
  useEffect(() => {
    const area = document.getElementById(textareaId);
    if (!area) return;
    const onPaste = (event: ClipboardEvent) => {
      const image = Array.from(event.clipboardData?.files ?? []).find((file) => file.type.startsWith("image/"));
      if (!image) return;
      event.preventDefault();
      void read(image);
    };
    area.addEventListener("paste", onPaste);
    return () => area.removeEventListener("paste", onPaste);
  }, [read, textareaId]);

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          aria-busy={busy}
          className="inline-flex h-9 items-center gap-2 rounded-full border border-line-strong bg-surface px-3.5 text-xs font-semibold text-fg transition hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green disabled:cursor-not-allowed disabled:opacity-60"
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6">
            <rect x="2.5" y="4.5" width="15" height="11" rx="2.5" />
            <circle cx="7.5" cy="9" r="1.5" />
            <path d="m4.5 14 4-4 3 3 2-2 2.5 2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {busy ? (
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" aria-hidden="true" />
          ) : null}
          {t("analyzer.readScreenshot")}
        </button>
        <p className="text-xs text-fg-muted">{t("analyzer.ocrHint")}</p>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = ""; // the same file can be picked again
          if (file) void read(file);
        }}
      />
      <p
        role="status"
        aria-live="polite"
        className={`text-xs ${status === "error" || status === "tooBig" ? "text-danger" : status === "done" ? "text-forest dark:text-brand-green" : "text-fg-muted"}`}
      >
        {status === "idle" ? "" : t(MESSAGE_KEY[status])}
      </p>
    </div>
  );
}
