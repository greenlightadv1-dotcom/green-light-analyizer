"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { useTranslation } from "@/components/LocaleProvider";
import type { Message } from "@/lib/deals/queries";
import { Composer } from "./Composer";
import { markRoomRead } from "./actions";
import { refreshNavBadges } from "@/components/dashboard/useNavBadges";
import { logoTile } from "@/lib/ui/logo-tile";

function formatTime(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * The message thread, live over Supabase Realtime (§9).
 *
 * Realtime respects RLS, so the subscription only ever delivers rows this
 * user's policies already admit — a chat_id guessed from elsewhere yields
 * nothing. Rows also arrive already masked, because masking happens server-side
 * before the INSERT (§6); there is no client-side filtering here and there must
 * not be, since a client-side filter is one devtools call away from bypass.
 */
export function DealRoom({
  chatId,
  initialMessages,
  currentUserId,
  isCreator = false,
  replyOff = false,
  demo = false,
  sender,
  footer = null,
}: {
  /** Shown at the end of the thread, as the demo's suggested reply. */
  footer?: ReactNode;
  /** Who the other side is, for the chat's header as on the demo. Left out, no header. */
  sender?: string;
  chatId: string;
  initialMessages: Message[];
  currentUserId: string;
  /** The creator of this room gets the negotiation co-pilot in the composer. */
  isCreator?: boolean;
  /** The sender is a no-reply or newsletter address: no composer, no AI reply. */
  replyOff?: boolean;
  /**
   * UI preview mode. Skips the Realtime subscription, which needs Supabase
   * credentials the preview deployment deliberately does not carry, and lets
   * the composer echo locally so the screen is explorable rather than inert.
   */
  demo?: boolean;
}) {
  const { t, locale } = useTranslation();
  // Fixed once per mount so the "today / yesterday" labels stay stable between renders.
  const [now] = useState(() => Date.now());
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (demo) return;
    const supabase = createClient();

    const channel = supabase
      .channel(`deal-room:${chatId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `chat_id=eq.${chatId}`,
        },
        (payload) => {
          const incoming = payload.new as Message;
          setMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming],
          );
          // Read on arrival: the room is open in front of them.
          if (incoming.sender_id !== currentUserId) {
            void markRoomRead(chatId).then(() => refreshNavBadges(true)).catch(() => {});
          }
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [chatId, demo, currentUserId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  return (
    <GlassPanel className="flex h-[72dvh] min-h-80 flex-col overflow-hidden lg:h-[calc(100vh-9rem)] lg:min-h-96">
      {sender ? (
        <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
          {(() => {
            const tile = logoTile(sender);
            return (
              <span className="app-logo-tile !h-10 !w-10 !rounded-control" style={{ background: tile.bg, color: tile.fg }} aria-hidden="true">
                {tile.letter}
              </span>
            );
          })()}
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-semibold text-fg" dir="ltr">{sender}</span>
            <span className="block truncate text-[13px] text-fg-muted">{t("appShell.room.masked")}</span>
          </span>
        </div>
      ) : null}
      <div className="flex-1 space-y-3 overflow-y-auto p-5">
        {messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-fg-muted">
            {t("inbox.noMessagesYet")}
          </p>
        ) : (
          messages.map((message, index) => {
            // A date heading whenever the day changes, so a thread that spans
            // days is not a column of bare times.
            const day = message.created_at ? new Date(message.created_at).toDateString() : "";
            const prevDay = index > 0 && messages[index - 1].created_at ? new Date(messages[index - 1].created_at as string).toDateString() : "";
            const showDay = !!day && day !== prevDay;
            const startOfToday = new Date(now).toDateString();
            const yesterday = new Date(now - 86_400_000).toDateString();
            const dayLabel = day === startOfToday ? t("ux.today") : day === yesterday ? t("ux.yesterday") : message.created_at ? new Date(message.created_at).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "long" }) : "";
            // sender_id is null for platform-authored messages: the Co-Pilot
            // summary and offers relayed in from email (§5.5), neither of which
            // has a Green Light account behind it.
            const relayed = message.sender_id === null;
            // The Co-Pilot's own summary (intake.ts summaryMessage) keeps the
            // dark system card; a sponsor's emailed words read as theirs.
            const system = relayed && message.message_text.startsWith("Deal Co-Pilot");
            const mine = !relayed && message.sender_id === currentUserId;

            return (
              <Fragment key={message.id}>
              {showDay ? <p className="py-1 text-center text-xs text-fg-muted">{dayLabel}</p> : null}
              <div
                className={`flex ${
                  system ? "justify-center" : mine ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[80%] rounded-[18px] px-4 py-2.5 ${
                    system
                      ? // Always a navy chip regardless of theme (the AI
                        // Co-Pilot's own accent surface, not app chrome), so
                        // its text stays literal white rather than the
                        // theme-reactive fg token — ink-on-navy in light
                        // mode would be close to unreadable.
                        "w-full max-w-full border border-white/8 bg-forest-strong text-white/85"
                      : mine
                        ? "rounded-ee-md bg-forest text-white dark:bg-brand-green dark:text-ink"
                        : "rounded-es-md border border-line bg-surface text-fg"
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap">
                    {message.message_text}
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <span
                      className={`text-xs ${system ? "text-white/40" : mine ? "text-white/60 dark:text-ink/60" : "text-fg-muted"}`}
                    >
                      {formatTime(message.created_at)}
                    </span>
                    {relayed ? (
                      <span className={`text-xs ${system ? "text-white/35" : "text-fg-muted"}`}>
                        {t("inbox.viaGreenLight")}
                      </span>
                    ) : null}
                    {message.is_masked ? (
                      <span
                        className={`text-xs ${mine ? "text-white/70 dark:text-ink/70" : "text-warning/70"}`}
                        title={t("inbox.filteredTitle")}
                      >
                        {t("inbox.filtered")}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
              </Fragment>
            );
          })
        )}
        {footer}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-fg/8 p-4">
        <Composer
          chatId={chatId}
          isCreator={isCreator}
          replyOff={replyOff}
          demo={demo}
          onDemoSend={(text) =>
            setMessages((prev) => [
              ...prev,
              {
                id: `demo-${prev.length}`,
                chat_id: chatId,
                sender_id: currentUserId,
                message_text: text,
                is_masked: false,
                relayed_at: null,
                relay_error: null,
                created_at: new Date().toISOString(),
              },
            ])
          }
        />
      </div>
    </GlassPanel>
  );
}
