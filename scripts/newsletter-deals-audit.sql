-- READ-ONLY. Lists email-born deal rooms that look like they came from a mass
-- mailing, by the same rules as src/lib/email/newsletter-filter.ts, using only
-- what a deal room stores (sender address, its opening message, the screener's
-- is_likely_sponsorship). The mail headers are not kept, so the header rules
-- (List-Unsubscribe, Precedence) cannot be re-run here: this finds a subset.
-- Changes nothing. Review the list before anything is deleted or hidden.
with first_msg as (
  select distinct on (m.chat_id) m.chat_id, m.message_text
  from public.messages m
  where m.sender_id is null and m.message_text not like 'Deal Co-Pilot%'
  order by m.chat_id, m.created_at
),
scored as (
  select
    d.id, d.created_at, d.sender_email, d.deal_status, d.offered_amount, d.sponsorship_type,
    d.is_likely_sponsorship,
    lower(split_part(d.sender_email, '@', 1)) as local_part,
    string_to_array(lower(split_part(d.sender_email, '@', 2)), '.') as labels,
    f.message_text
  from public.deal_chats d
  left join first_msg f on f.chat_id = d.id
  where d.company_id is null            -- email-born, not an in-app Discover offer
)
select
  id, created_at, sender_email, deal_status, offered_amount, sponsorship_type,
  array_remove(array[
    case when local_part ~ '^(no[-_.]?reply|do[-_.]?not[-_.]?reply|newsletters?|news|mailer|mailing|updates?|marketing|promo(tion)?s?|digest|bulk|bounces?)([-_.+].*)?$' then 'newsletter/no-reply sender' end,
    case when array_length(labels, 1) >= 3 and labels[1] in ('news','newsletter','newsletters','mail','mailer','mailing','e','em','email','mkt','marketing','updates','promo','promos') then 'mailing send-subdomain' end,
    case when message_text ~* 'unsubscribe|view (this )?(email )?in (your )?browser|manage (your )?(email )?(preferences|subscription)|إلغاء\s?الاشتراك' then 'footer text in the body' end,
    case when message_text ~* 'black friday|cyber monday|shop now|sale ends|limited[- ]time|\d{1,3}\s?% off' then 'promotional wording' end,
    case when is_likely_sponsorship = false then 'screener flagged it as not an offer' end
  ], null) as why,
  left(split_part(coalesce(message_text, ''), E'\n', 1), 90) as subject_line
from scored
where local_part ~ '^(no[-_.]?reply|do[-_.]?not[-_.]?reply|newsletters?|news|mailer|mailing|updates?|marketing|promo(tion)?s?|digest|bulk|bounces?)([-_.+].*)?$'
   or (array_length(labels, 1) >= 3 and labels[1] in ('news','newsletter','newsletters','mail','mailer','mailing','e','em','email','mkt','marketing','updates','promo','promos'))
   or message_text ~* 'unsubscribe|view (this )?(email )?in (your )?browser|manage (your )?(email )?(preferences|subscription)|إلغاء\s?الاشتراك'
   or message_text ~* 'black friday|cyber monday|shop now|sale ends|limited[- ]time|\d{1,3}\s?% off'
   or is_likely_sponsorship = false
order by created_at desc;
