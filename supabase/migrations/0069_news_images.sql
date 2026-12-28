-- ===========================================================================
-- 0069 — News cards with a picture and a short summary (owner-requested,
-- 2026-12-28). CLAUDE.md §51.
--
-- WHAT
--   1. news_items.image_url: the picture GDELT gives for an article
--      ("socialimage", the article's own share picture). Only an https link is
--      kept; the picture itself is never copied or stored.
--   2. creator_news_suggestions.image_url: the picture shown on G's news card,
--      GDELT's or the article's own og:image, read when G writes the card.
--   3. creator_news_suggestions.summary: two short lines, in the creator's
--      language, on what the news says, written by G from the headline and
--      the article's own description only.
--
-- ACCESS unchanged (news_items: signed-in read; suggestions: service role).
-- PREREQUISITES 0037 (news_items), 0065 (creator_news_suggestions).
-- IDEMPOTENT. Applied to the live database on 2026-12-28 on the owner's yes.
--
-- ROLLBACK (drops the pictures and summaries only; ask first):
--   alter table public.creator_news_suggestions drop column if exists summary;
--   alter table public.creator_news_suggestions drop column if exists image_url;
--   alter table public.news_items drop column if exists image_url;
-- ===========================================================================

alter table public.news_items
  add column if not exists image_url text
    check (image_url is null or (image_url ~ '^https://' and char_length(image_url) <= 1000));

alter table public.creator_news_suggestions
  add column if not exists image_url text
    check (image_url is null or (image_url ~ '^https://' and char_length(image_url) <= 1000)),
  add column if not exists summary text not null default ''
    check (char_length(summary) <= 600);
