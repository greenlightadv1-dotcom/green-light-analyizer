"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { useTranslation } from "@/components/LocaleProvider";
import type { Message } from "@/lib/deals/queries";
import { Composer } from "./Composer";
import { markRoomRead } from "./actions";
import { refreshNavBadges } from "@/components/dashboard/useNavBadges";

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
}: {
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
    <GlassPanel className="flex h-[70dvh] min-h-80 flex-col overflow-hidden lg:h-[calc(100vh-16rem)] lg:min-h-96">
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
            const system = message.sender_id === null;
            const mine = !system && message.sender_id === currentUserId;

            return (
              <Fragment key={message.id}>
              {showDay ? <p className="py-1 text-center text-xs text-fg-muted">{dayLabel}</p> : null}
              <div
                className={`flex ${
                  system ? "justify-center" : mine ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 ${
                    system
                      ? // Always a navy chip regardless of theme (the AI
                        // Co-Pilot's own accent surface, not app chrome), so
                        // its text stays literal white rather than the
                        // theme-reactive fg token — ink-on-navy in light
                        // mode would be close to unreadable.
                        "w-full max-w-full border border-white/8 bg-forest-strong text-white/80"
                      : mine
                        ? "bg-brand-green/15 text-fg"
                        : "bg-fg/6 text-fg/90"
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap">
                    {message.message_text}
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <span
                      className={`text-xs ${system ? "text-white/35" : "text-fg-muted"}`}
                    >
                      {formatTime(message.created_at)}
                    </span>
                    {system ? (
                      <span className="text-xs text-white/35">
                        {t("inbox.viaGreenLight")}
                      </span>
                    ) : null}
                    {message.is_masked ? (
                      <span
                        className="text-xs text-warning/70"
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
