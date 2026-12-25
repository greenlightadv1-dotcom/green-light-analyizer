"use client";

import { useState, useTransition } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { useTranslation } from "@/components/LocaleProvider";
import { sendJoinInvite } from "@/lib/invites/actions";
import { siteUrl } from "@/lib/constants/site";
import {
  checkInviteMessage,
  defaultInviteMessage,
  joinUrl,
  MESSAGE_MAX,
  normalizeInviteEmail,
  normalizeWhatsAppPhone,
  whatsappText,
  whatsappUrl,
  type InviteKind,
  type InviteLanguage,
} from "@/lib/invites/rules";

type Channel = "email" | "whatsapp";

const textareaClass =
  "w-full resize-y rounded-control border border-line-strong bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-fg placeholder:text-fg-subtle transition focus:border-forest focus:ring-3 focus:ring-brand-green/30 dark:focus:border-brand-green focus:outline-none";

/** A two- or three-way pill switch; one option is always chosen. */
function Choice<V extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: V;
  options: { value: V; label: string; icon?: React.ReactNode }[];
  onChange: (v: V) => void;
}) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="mb-1.5 block text-sm font-medium text-fg-secondary">{label}</legend>
      <div className="grid gap-1 rounded-full bg-surface-soft p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(o.value)}
              className={`relative inline-flex h-10 items-center justify-center gap-1.5 rounded-full text-sm font-semibold transition-colors focus-visible:focus-ring ${
                on ? "text-fg" : "text-fg-muted hover:text-fg"
              }`}
            >
              {on ? (
                <motion.span
                  layoutId={`choice-${label}`}
                  className="absolute inset-0 rounded-full bg-surface shadow-[0_1px_2px_rgba(14,18,16,0.08),0_8px_18px_-12px_rgba(14,18,16,0.3)]"
                  transition={{ type: "spring", stiffness: 500, damping: 38 }}
                />
              ) : null}
              <span className="relative inline-flex items-center gap-1.5">
                {o.icon}
                {o.label}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

const MailIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <path d="m4 7 8 6 8-6" />
  </svg>
);

const ChatIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
    <path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z" />
  </svg>
);

/**
 * "Invite to join" (2026-12-22): the top-bar button and its dialog, shown to
 * admins only since 2026-12-25 (TopBar; the server action checks it too). An admin
 * invites one creator or company by an email address or WhatsApp number they
 * type. Email is sent by the server from the platform's own address
 * (lib/invites/actions.ts); WhatsApp opens on the member's own phone with the
 * message filled in, and nothing is sent by us.
 */
export function InviteButton({ inviterName, demo = false }: { inviterName: string; demo?: boolean }) {
  const { t, locale } = useTranslation();
  const startLanguage: InviteLanguage = locale === "ar" ? "ar" : "en";

  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<InviteKind>("creator");
  const [channel, setChannel] = useState<Channel>("email");
  const [language, setLanguage] = useState<InviteLanguage>(startLanguage);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState(() => defaultInviteMessage("creator", startLanguage, inviterName));
  const [edited, setEdited] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function refreshTemplate(nextKind: InviteKind, nextLanguage: InviteLanguage) {
    if (!edited) setMessage(defaultInviteMessage(nextKind, nextLanguage, inviterName));
  }

  function openDialog() {
    setError(null);
    setNotice(null);
    setOpen(true);
  }

  function messageError(): string | null {
    const check = checkInviteMessage(message);
    return check.ok ? null : t(`invites.errors.${check.reason}`);
  }

  function submit() {
    setError(null);
    setNotice(null);
    const msgError = messageError();
    if (msgError) return setError(msgError);
    const text = checkInviteMessage(message);
    if (!text.ok) return;

    if (channel === "whatsapp") {
      const digits = normalizeWhatsAppPhone(phone);
      if (digits === null) return setError(t("invites.errors.bad_phone"));
      const url = whatsappUrl(digits, whatsappText(text.message, joinUrl(siteUrl(), kind)));
      window.open(url, "_blank", "noopener,noreferrer");
      setNotice(t("invites.whatsappOpened"));
      return;
    }

    const address = normalizeInviteEmail(email);
    if (!address) return setError(t("invites.errors.bad_email"));
    if (demo) return setNotice(t("invites.previewNote"));

    startTransition(async () => {
      try {
        const result = await sendJoinInvite({ kind, language, email: address, message: text.message });
        if (result.ok) {
          setNotice(t("invites.sent", { email: address }));
          setEmail("");
        } else if (result.code === "rate_limited") {
          setError(t("invites.errors.rate_limited"));
        } else {
          setError(t(`invites.errors.${result.code}`));
        }
      } catch {
        setError(t("invites.errors.send_failed"));
      }
    });
  }

  const over = message.length > MESSAGE_MAX;

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        aria-label={t("invites.buttonLabel")}
        title={t("invites.buttonLabel")}
        className="app-invitebtn focus-visible:focus-ring"
      >
        <span className="ic" aria-hidden>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-[17px] w-[17px]">
            <circle cx="9.5" cy="8" r="3.5" />
            <path d="M3 19.5a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6" />
          </svg>
        </span>
        <span className="lbl">{t("invites.button")}</span>
      </button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        dismissible={!pending}
        title={t("invites.title")}
        description={t("invites.description")}
        footer={
          <>
            <Button variant="ghost" fullWidth={false} onClick={() => setOpen(false)} disabled={pending}>
              {t("ui.close")}
            </Button>
            <Button fullWidth={false} onClick={submit} disabled={pending || over}>
              {channel === "whatsapp" ? ChatIcon : MailIcon}
              {pending ? t("invites.sending") : channel === "whatsapp" ? t("invites.openWhatsapp") : t("invites.send")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Choice
            label={t("invites.who")}
            value={kind}
            onChange={(v) => {
              setKind(v);
              refreshTemplate(v, language);
            }}
            options={[
              { value: "creator", label: t("invites.creator") },
              { value: "company", label: t("invites.company") },
            ]}
          />
          <Choice
            label={t("invites.channel")}
            value={channel}
            onChange={(v) => {
              setChannel(v);
              setError(null);
              setNotice(null);
            }}
            options={[
              { value: "email", label: t("invites.email"), icon: MailIcon },
              { value: "whatsapp", label: t("invites.whatsapp"), icon: ChatIcon },
            ]}
          />

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={channel}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              {channel === "email" ? (
                <Field
                  id="invite-email"
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  dir="ltr"
                  label={t("invites.emailLabel")}
                  hint={t("invites.emailHint")}
                  placeholder="name@company.com"
                  value={email}
                  maxLength={254}
                  onChange={(e) => setEmail(e.target.value)}
                />
              ) : (
                <Field
                  id="invite-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="off"
                  dir="ltr"
                  label={t("invites.phoneLabel")}
                  hint={t("invites.phoneHint")}
                  placeholder="+20 100 123 4567"
                  value={phone}
                  maxLength={24}
                  onChange={(e) => setPhone(e.target.value)}
                />
              )}
            </motion.div>
          </AnimatePresence>

          <Choice
            label={t("invites.language")}
            value={language}
            onChange={(v) => {
              setLanguage(v);
              refreshTemplate(kind, v);
            }}
            options={[
              { value: "ar", label: t("invites.languageAr") },
              { value: "en", label: t("invites.languageEn") },
            ]}
          />

          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor="invite-message" className="block text-sm font-medium text-fg-secondary">
                {t("invites.messageLabel")}
              </label>
              {edited ? (
                <button
                  type="button"
                  onClick={() => {
                    setEdited(false);
                    setMessage(defaultInviteMessage(kind, language, inviterName));
                  }}
                  className="text-xs font-semibold text-accent underline-offset-2 hover:underline focus-visible:focus-ring"
                >
                  {t("invites.reset")}
                </button>
              ) : null}
            </div>
            <textarea
              id="invite-message"
              rows={7}
              dir={language === "ar" ? "rtl" : "ltr"}
              aria-describedby="invite-message-hint"
              className={textareaClass}
              value={message}
              onChange={(e) => {
                setEdited(true);
                setMessage(e.target.value);
              }}
            />
            <div className="flex items-start justify-between gap-3">
              <p id="invite-message-hint" className="text-xs text-fg-muted">
                {t("invites.messageHint")}
              </p>
              <span className={`shrink-0 text-xs tabular-nums ${over ? "text-danger" : "text-fg-subtle"}`} dir="ltr">
                {t("invites.count", { n: message.length, max: MESSAGE_MAX })}
              </span>
            </div>
          </div>

          {error ? <Alert>{error}</Alert> : null}
          {notice ? <Alert tone="info">{notice}</Alert> : null}
          {channel === "email" ? <p className="text-xs text-fg-subtle">{t("invites.limits")}</p> : null}
        </div>
      </Dialog>
    </>
  );
}
