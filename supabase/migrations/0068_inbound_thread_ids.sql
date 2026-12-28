-- ===========================================================================
-- 0068 — Reply in the same email conversation (owner-requested, 2026-12-28).
--
-- WHY
--   A company emails the creator's own inbox; the creator's Gmail rule
--   forwards it to their alias; the creator answers inside Green Light. The
--   answer goes out from the platform's address (§6), but it opened a new
--   conversation in the company's inbox because it carried no reference to
--   the company's email. Mail clients thread a reply by the original's RFC
--   Message-ID (In-Reply-To / References), which was never stored:
--   provider_message_id is Resend's own id, not the header.
--
-- WHAT
--   inbound_emails.rfc_message_id  — the delivery's Message-ID header.
--   inbound_emails.rfc_references  — the ids before it (References +
--                                    In-Reply-To), space-separated.
--   Both are message ids only: no body, no address beyond what an id holds.
--   An index finds a room's latest anchored email for each relay.
--
-- COMPATIBILITY
--   The code reads and writes these columns best-effort. Until this runs,
--   intake skips the write and the relay still answers the company's own
--   subject ("Re: …", already stored since 0021), just without the reference.
--
-- PREREQUISITES 0008 (inbound_emails), 0021 (inbound_emails.subject).
-- IDEMPOTENT. NOT APPLIED until the owner says yes.
-- ===========================================================================

alter table public.inbound_emails
  add column if not exists rfc_message_id text,
  add column if not exists rfc_references text;

comment on column public.inbound_emails.rfc_message_id is
  'RFC Message-ID header of this delivery (0068). Used as In-Reply-To when the creator answers from the deal room, so the reply lands in the company''s own conversation.';
comment on column public.inbound_emails.rfc_references is
  'Message ids before this one (References + In-Reply-To), space-separated (0068). Extended and sent as References on the relayed reply.';

create index if not exists inbound_emails_chat_thread_idx
  on public.inbound_emails (chat_id, created_at desc)
  where rfc_message_id is not null;
