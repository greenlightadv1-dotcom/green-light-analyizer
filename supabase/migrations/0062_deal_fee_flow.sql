-- 0062_deal_fee_flow.sql
--
-- The deal's money steps under the deal contract of 2026-12-26 (clauses 4.2,
-- 6.2, 7.1-7.3 and 15.3). Green Light never receives, holds or moves deal
-- money (Central Bank Law 194/2020, art. 184; see lib/wallet/money.ts):
--
--   1. Terms agreed (collab_confirm_terms, unchanged): the collaboration is
--      'active' and the platform service fee is due. The fee is 7% of the
--      deal: 4% the company's and 3% the creator's, which the company pays on
--      the creator's behalf and deducts from the creator's payment. The rates
--      are copied onto the row, so a later rate change does not touch an
--      agreed deal (clause 6.2).
--   2. The company pays the fee to Green Light through a payment link (an
--      admin sets the link and marks it paid until Kashier is wired). Until it
--      is paid the creator cannot submit work.
--   3. The creator submits a draft; the company approves within 3 working days
--      or it counts as approved (clause 4.2).
--   4. The company pays the creator the amount minus the creator's 3%
--      directly and records the proof of transfer (clause 7.3).
--   5. The creator confirms receipt or disputes within 3 working days; no
--      answer counts as received (clause 7.3). Then the creator publishes.
--   Cancellation (clause 15.3): a creator who cancels after the fee is paid
--   leaves the fee to be refunded or credited to the company; a company that
--   cancels after the fee is paid does not get it back. An admin records the
--   outcome; the refund itself is made outside this database.
--
-- Working days skip Friday and Saturday (clause 1.2). Egyptian public holidays
-- are NOT known here: a deadline that falls over a holiday ends early. Deemed
-- approvals and receipts are applied when a party or an admin opens the
-- collaboration (collab_apply_deadlines), not by a timer.
--
-- Re-creates collab_submit_deliverable, collab_complete and collab_cancel
-- from their 0026 bodies (the live definitions matched 0026 on 2026-12-26),
-- each with the one added check marked "0062". No collaboration existed on
-- the live database that day.

-- ---------------------------------------------------------------------------
-- Columns
-- ---------------------------------------------------------------------------
alter table public.collaborations
  add column if not exists fee_company_bps integer not null default 400 check (fee_company_bps between 0 and 5000),
  add column if not exists fee_creator_bps integer not null default 300 check (fee_creator_bps between 0 and 5000),
  add column if not exists fee_link text
    check (fee_link is null or (char_length(fee_link) <= 500 and fee_link ~ '^https://')),
  add column if not exists fee_paid_at timestamptz,
  add column if not exists fee_marked_by uuid references public.profiles (id) on delete set null,
  add column if not exists fee_outcome text
    check (fee_outcome is null or fee_outcome in ('refund_due', 'refunded', 'credited', 'kept')),
  add column if not exists payout_details text
    check (payout_details is null or char_length(payout_details) <= 300),
  add column if not exists payment_reference text
    check (payment_reference is null or char_length(payment_reference) between 2 and 120),
  add column if not exists payment_date date,
  add column if not exists payment_amount_usd numeric(10, 2)
    check (payment_amount_usd is null or payment_amount_usd > 0),
  add column if not exists payment_proof_url text
    check (payment_proof_url is null or (char_length(payment_proof_url) <= 500 and payment_proof_url ~ '^https://')),
  add column if not exists payment_proof_at timestamptz,
  add column if not exists payment_disputed_at timestamptz,
  add column if not exists payment_dispute_note text
    check (payment_dispute_note is null or char_length(payment_dispute_note) <= 1000),
  add column if not exists payment_received_at timestamptz,
  add column if not exists payment_received_deemed boolean not null default false,
  add column if not exists published_url text
    check (published_url is null or (char_length(published_url) <= 500 and published_url ~ '^https://')),
  add column if not exists published_at timestamptz;

alter table public.deliverables
  add column if not exists approved_deemed boolean not null default false;

comment on column public.collaborations.fee_link is
  'Payment link for Green Light''s platform fee (Kashier, once wired). Set by an admin. Never deal money.';
comment on column public.collaborations.payout_details is
  'Where the creator receives the company''s direct payment (InstaPay, wallet or bank), written by the creator for this deal only.';

-- ---------------------------------------------------------------------------
-- Event kinds (history and notifications)
-- ---------------------------------------------------------------------------
alter table public.collaboration_events drop constraint if exists collaboration_events_event_type_check;
alter table public.collaboration_events add constraint collaboration_events_event_type_check check (event_type in (
  'invitation_sent', 'invitation_revised', 'invitation_withdrawn', 'invitation_declined',
  'changes_requested', 'invitation_accepted', 'terms_proposed', 'terms_confirmed', 'terms_agreed',
  'deliverable_added', 'deliverable_removed', 'deliverable_submitted', 'revision_requested',
  'deliverable_approved', 'collaboration_completed', 'collaboration_cancelled',
  'fee_link_set', 'fee_paid', 'deliverable_deemed_approved', 'payment_proof_uploaded',
  'payment_confirmed', 'payment_deemed_received', 'payment_disputed', 'content_published',
  'fee_outcome_set'));

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'invitation_sent', 'invitation_revised', 'invitation_withdrawn', 'invitation_declined',
  'changes_requested', 'invitation_accepted', 'terms_proposed', 'terms_confirmed', 'terms_agreed',
  'deliverable_added', 'deliverable_removed', 'deliverable_submitted', 'revision_requested',
  'deliverable_approved', 'collaboration_completed', 'collaboration_cancelled', 'message_received',
  'fee_link_set', 'fee_paid', 'deliverable_deemed_approved', 'payment_proof_uploaded',
  'payment_confirmed', 'payment_deemed_received', 'payment_disputed', 'content_published',
  'fee_outcome_set'));

-- The new kinds go to existing preference categories, so no setting changes.
create or replace function private.notification_category(p_kind text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_kind in ('invitation_sent', 'invitation_revised', 'invitation_withdrawn', 'invitation_declined',
                    'changes_requested', 'invitation_accepted') then 'invitations'
    when p_kind in ('terms_proposed', 'terms_confirmed', 'terms_agreed') then 'terms'
    when p_kind in ('deliverable_added', 'deliverable_removed', 'deliverable_submitted',
                    'revision_requested', 'deliverable_approved', 'deliverable_deemed_approved',
                    'content_published') then 'deliverables'
    when p_kind in ('collaboration_completed', 'collaboration_cancelled', 'fee_link_set', 'fee_paid',
                    'payment_proof_uploaded', 'payment_confirmed', 'payment_deemed_received',
                    'payment_disputed', 'fee_outcome_set') then 'status'
  end
$$;
revoke all on function private.notification_category(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Working days: p_days days after p_from, skipping Friday and Saturday,
-- counted on Cairo calendar days; the result keeps p_from's time of day.
-- ---------------------------------------------------------------------------
create or replace function private.add_working_days(p_from timestamptz, p_days integer)
returns timestamptz language plpgsql immutable set search_path = '' as $$
declare
  v_local timestamp := p_from at time zone 'Africa/Cairo';
  v_left integer := greatest(p_days, 0);
begin
  while v_left > 0 loop
    v_local := v_local + interval '1 day';
    if extract(isodow from v_local) not in (5, 6) then
      v_left := v_left - 1;
    end if;
  end loop;
  return v_local at time zone 'Africa/Cairo';
end $$;
revoke all on function private.add_working_days(timestamptz, integer) from public, anon, authenticated;

create or replace function private.is_active_admin(p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = p_id and role = 'admin' and account_status = 'active' and banned_at is null
  )
$$;
revoke all on function private.is_active_admin(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Fee (admin until Kashier is wired)
-- ---------------------------------------------------------------------------
create or replace function public.collab_fee_set_link(p_admin uuid, p_collab uuid, p_link text)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.collaborations;
begin
  if not private.is_active_admin(p_admin) then raise exception 'collab:not_allowed'; end if;
  select * into c from public.collaborations where id = p_collab for update;
  if c.id is null then raise exception 'collab:not_found'; end if;
  if c.status <> 'active' or c.fee_paid_at is not null then raise exception 'collab:invalid_state'; end if;
  if p_link is null or char_length(p_link) > 500 or p_link !~ '^https://' then raise exception 'collab:invalid_input'; end if;
  update public.collaborations set fee_link = p_link, updated_at = now() where id = p_collab;
  perform public.collab_log(p_admin, c.invitation_id, p_collab, null, 'fee_link_set', '{}');
end $$;

create or replace function public.collab_fee_mark_paid(p_admin uuid, p_collab uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.collaborations;
begin
  if not private.is_active_admin(p_admin) then raise exception 'collab:not_allowed'; end if;
  select * into c from public.collaborations where id = p_collab for update;
  if c.id is null then raise exception 'collab:not_found'; end if;
  if c.status <> 'active' or c.fee_paid_at is not null then raise exception 'collab:invalid_state'; end if;
  update public.collaborations set fee_paid_at = now(), fee_marked_by = p_admin, updated_at = now() where id = p_collab;
  perform public.collab_log(p_admin, c.invitation_id, p_collab, null, 'fee_paid',
    jsonb_build_object('company_bps', c.fee_company_bps, 'creator_bps', c.fee_creator_bps));
end $$;

-- After a cancellation: 'refunded' or 'credited' (the company's choice) once
-- the refund was made outside this database, or 'kept'.
create or replace function public.collab_fee_set_outcome(p_admin uuid, p_collab uuid, p_outcome text)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.collaborations;
begin
  if not private.is_active_admin(p_admin) then raise exception 'collab:not_allowed'; end if;
  select * into c from public.collaborations where id = p_collab for update;
  if c.id is null then raise exception 'collab:not_found'; end if;
  if c.status <> 'cancelled' or c.fee_paid_at is null or c.fee_outcome not in ('refund_due', 'kept') then
    raise exception 'collab:invalid_state';
  end if;
  if p_outcome not in ('refunded', 'credited', 'kept') then raise exception 'collab:invalid_input'; end if;
  update public.collaborations set fee_outcome = p_outcome, updated_at = now() where id = p_collab;
  perform public.collab_log(p_admin, c.invitation_id, p_collab, null, 'fee_outcome_set', jsonb_build_object('outcome', p_outcome));
end $$;

-- ---------------------------------------------------------------------------
-- Creator: where to be paid, and publishing
-- ---------------------------------------------------------------------------
create or replace function public.collab_set_payout_details(p_creator uuid, p_collab uuid, p_details text)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.collaborations;
begin
  select * into c from public.collaborations where id = p_collab for update;
  if c.id is null or c.creator_id <> p_creator then raise exception 'collab:not_found'; end if;
  if c.status <> 'active' or c.payment_received_at is not null then raise exception 'collab:invalid_state'; end if;
  if p_details is null or char_length(btrim(p_details)) < 3 or char_length(p_details) > 300 then
    raise exception 'collab:invalid_input';
  end if;
  update public.collaborations set payout_details = btrim(p_details), updated_at = now() where id = p_collab;
end $$;

create or replace function public.collab_mark_published(p_creator uuid, p_collab uuid, p_url text)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.collaborations;
begin
  select * into c from public.collaborations where id = p_collab for update;
  if c.id is null or c.creator_id <> p_creator then raise exception 'collab:not_found'; end if;
  if c.status <> 'active' then raise exception 'collab:not_active'; end if;
  if c.payment_received_at is null then raise exception 'collab:payment_open'; end if;
  if c.published_at is not null then raise exception 'collab:invalid_state'; end if;
  if p_url is null or char_length(p_url) > 500 or p_url !~ '^https://' then raise exception 'collab:invalid_input'; end if;
  update public.collaborations set published_url = p_url, published_at = now(), updated_at = now() where id = p_collab;
  perform public.collab_log(p_creator, c.invitation_id, p_collab, null, 'content_published', '{}');
end $$;

-- ---------------------------------------------------------------------------
-- Company: proof of the direct transfer; creator: confirm or dispute
-- ---------------------------------------------------------------------------
create or replace function public.collab_submit_payment_proof(
  p_company uuid, p_collab uuid, p_reference text, p_date date, p_amount numeric, p_url text
) returns void language plpgsql security definer set search_path = '' as $$
declare c public.collaborations;
begin
  select * into c from public.collaborations where id = p_collab for update;
  if c.id is null or c.company_id <> p_company then raise exception 'collab:not_found'; end if;
  if c.status <> 'active' then raise exception 'collab:not_active'; end if;
  if c.fee_paid_at is null then raise exception 'collab:fee_unpaid'; end if;
  if not exists (select 1 from public.deliverables where collaboration_id = p_collab) then
    raise exception 'collab:no_deliverables';
  end if;
  if exists (select 1 from public.deliverables where collaboration_id = p_collab and status <> 'approved') then
    raise exception 'collab:deliverables_open';
  end if;
  if c.payment_received_at is not null or (c.payment_proof_at is not null and c.payment_disputed_at is null) then
    raise exception 'collab:invalid_state';
  end if;
  if p_reference is null or char_length(btrim(p_reference)) not between 2 and 120
     or p_date is null or p_date > (now() at time zone 'Africa/Cairo')::date
     or p_amount is null or p_amount <= 0
     or (p_url is not null and (char_length(p_url) > 500 or p_url !~ '^https://')) then
    raise exception 'collab:invalid_input';
  end if;
  update public.collaborations
    set payment_reference = btrim(p_reference), payment_date = p_date, payment_amount_usd = p_amount,
        payment_proof_url = p_url, payment_proof_at = now(),
        payment_disputed_at = null, payment_dispute_note = null, updated_at = now()
    where id = p_collab;
  perform public.collab_log(p_company, c.invitation_id, p_collab, null, 'payment_proof_uploaded',
    jsonb_build_object('amount', p_amount));
end $$;

create or replace function public.collab_respond_payment(p_creator uuid, p_collab uuid, p_decision text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.collaborations;
begin
  select * into c from public.collaborations where id = p_collab for update;
  if c.id is null or c.creator_id <> p_creator then raise exception 'collab:not_found'; end if;
  if c.status <> 'active' then raise exception 'collab:not_active'; end if;
  if c.payment_proof_at is null or c.payment_received_at is not null or c.payment_disputed_at is not null then
    raise exception 'collab:invalid_state';
  end if;
  if p_decision = 'confirm' then
    update public.collaborations set payment_received_at = now(), updated_at = now() where id = p_collab;
    if c.deal_chat_id is not null then
      update public.deal_chats set deal_status = 'paid' where id = c.deal_chat_id;
    end if;
    perform public.collab_log(p_creator, c.invitation_id, p_collab, null, 'payment_confirmed', '{}');
  elsif p_decision = 'dispute' then
    if p_note is null or char_length(btrim(p_note)) < 3 or char_length(p_note) > 1000 then
      raise exception 'collab:note_required';
    end if;
    update public.collaborations
      set payment_disputed_at = now(), payment_dispute_note = p_note, updated_at = now()
      where id = p_collab;
    if c.deal_chat_id is not null then
      update public.deal_chats set deal_status = 'disputed' where id = c.deal_chat_id and deal_status <> 'paid';
    end if;
    perform public.collab_log(p_creator, c.invitation_id, p_collab, null, 'payment_disputed', '{}');
  else
    raise exception 'collab:invalid_input';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Deemed approval (clause 4.2) and deemed receipt (clause 7.3), applied on read.
-- Returns how many things it settled.
-- ---------------------------------------------------------------------------
create or replace function public.collab_apply_deadlines(p_collab uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare c public.collaborations; d record; n integer := 0;
begin
  select * into c from public.collaborations where id = p_collab for update;
  if c.id is null or c.status <> 'active' then return 0; end if;

  for d in
    select id from public.deliverables
    where collaboration_id = p_collab and status = 'submitted' and submitted_at is not null
      and private.add_working_days(submitted_at, 3) <= now()
    for update
  loop
    update public.deliverables
      set status = 'approved', approved_at = now(), approved_deemed = true, updated_at = now()
      where id = d.id;
    perform public.collab_log(null, c.invitation_id, p_collab, d.id, 'deliverable_deemed_approved', '{}');
    n := n + 1;
  end loop;

  if c.payment_proof_at is not null and c.payment_received_at is null and c.payment_disputed_at is null
     and private.add_working_days(c.payment_proof_at, 3) <= now() then
    update public.collaborations
      set payment_received_at = now(), payment_received_deemed = true, updated_at = now()
      where id = p_collab;
    if c.deal_chat_id is not null then
      update public.deal_chats set deal_status = 'paid' where id = c.deal_chat_id;
    end if;
    perform public.collab_log(null, c.invitation_id, p_collab, null, 'payment_deemed_received', '{}');
    n := n + 1;
  end if;
  return n;
end $$;

-- ---------------------------------------------------------------------------
-- 0026 functions, re-created with one added check each
-- ---------------------------------------------------------------------------
create or replace function public.collab_submit_deliverable(
  p_creator uuid, p_deliverable uuid, p_url text, p_note text
) returns void language plpgsql security definer set search_path = '' as $$
declare d public.deliverables; c public.collaborations;
begin
  select * into d from public.deliverables where id = p_deliverable for update;
  if d.id is null then raise exception 'collab:not_found'; end if;
  select * into c from public.collaborations where id = d.collaboration_id for update;
  if c.creator_id <> p_creator then raise exception 'collab:not_found'; end if;
  if c.status <> 'active' then raise exception 'collab:not_active'; end if;
  -- 0062: no obligation on the creator before the platform fee is paid (clause 6.2).
  if c.fee_paid_at is null then raise exception 'collab:fee_unpaid'; end if;
  if d.status not in ('pending', 'revision_requested') then raise exception 'collab:invalid_state'; end if;
  if (p_url is null or btrim(p_url) = '') and (p_note is null or btrim(p_note) = '') then
    raise exception 'collab:invalid_input';
  end if;
  update public.deliverables
    set status = 'submitted', submission_url = nullif(btrim(p_url), ''), submission_note = p_note,
        submitted_at = now(), updated_at = now()
    where id = p_deliverable;
  perform public.collab_log(p_creator, c.invitation_id, c.id, d.id, 'deliverable_submitted',
    jsonb_build_object('revision', d.revision_count));
end $$;

create or replace function public.collab_complete(p_company uuid, p_collab uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.collaborations;
begin
  select * into c from public.collaborations where id = p_collab for update;
  if c.id is null or c.company_id <> p_company then raise exception 'collab:not_found'; end if;
  if c.status <> 'active' then raise exception 'collab:not_active'; end if;
  if not exists (select 1 from public.deliverables where collaboration_id = p_collab) then
    raise exception 'collab:no_deliverables';
  end if;
  if exists (select 1 from public.deliverables where collaboration_id = p_collab and status <> 'approved') then
    raise exception 'collab:deliverables_open';
  end if;
  -- 0062: closed only once the creator has the money (confirmed or deemed).
  if c.payment_received_at is null then raise exception 'collab:payment_open'; end if;
  update public.collaborations set status = 'completed', completed_at = now(), updated_at = now() where id = p_collab;
  perform public.collab_log(p_company, c.invitation_id, p_collab, null, 'collaboration_completed', '{}');
end $$;

create or replace function public.collab_cancel(p_actor uuid, p_collab uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.collaborations;
begin
  select * into c from public.collaborations where id = p_collab for update;
  if c.id is null or p_actor not in (c.company_id, c.creator_id) then raise exception 'collab:not_found'; end if;
  if c.status not in ('negotiating', 'active') then raise exception 'collab:invalid_state'; end if;
  -- 0062: once the creator has the money the deal is settled; a problem goes to support.
  if c.payment_received_at is not null then raise exception 'collab:invalid_state'; end if;
  if p_reason is null or char_length(btrim(p_reason)) < 3 then raise exception 'collab:note_required'; end if;
  update public.collaborations
    set status = 'cancelled', cancelled_at = now(), cancelled_by = p_actor, cancel_reason = p_reason, updated_at = now(),
        -- 0062, clause 15.3: after the fee is paid, a creator's cancellation
        -- leaves it to be refunded or credited; the company's keeps it.
        fee_outcome = case
          when c.fee_paid_at is null then null
          when p_actor = c.creator_id then 'refund_due'
          else 'kept'
        end
    where id = p_collab;
  perform public.collab_log(p_actor, c.invitation_id, p_collab, null, 'collaboration_cancelled',
    jsonb_build_object('from_status', c.status));
end $$;

-- Only the server may call the transition functions.
do $$
declare f text;
begin
  foreach f in array array[
    'public.collab_fee_set_link(uuid,uuid,text)',
    'public.collab_fee_mark_paid(uuid,uuid)',
    'public.collab_fee_set_outcome(uuid,uuid,text)',
    'public.collab_set_payout_details(uuid,uuid,text)',
    'public.collab_mark_published(uuid,uuid,text)',
    'public.collab_submit_payment_proof(uuid,uuid,text,date,numeric,text)',
    'public.collab_respond_payment(uuid,uuid,text,text)',
    'public.collab_apply_deadlines(uuid)',
    'public.collab_submit_deliverable(uuid,uuid,text,text)',
    'public.collab_complete(uuid,uuid)',
    'public.collab_cancel(uuid,uuid,text)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
