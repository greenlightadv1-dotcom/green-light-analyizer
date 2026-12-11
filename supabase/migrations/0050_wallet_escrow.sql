-- 0050 — Wallet and deal escrow.
--
-- The money flow the owner asked for (2026-12-11):
--   * A company's wallet is topped up. There is no payment gateway yet, so a
--     top-up is recorded by an admin after the money has actually arrived
--     (Vodafone Cash / InstaPay / card, reconciled by hand, like `paid` today).
--   * When a deal is agreed, the company puts the deal's amount (plus its own
--     fee) into escrow. The money leaves `available` and sits in `held`, so the
--     company cannot spend it twice and the creator can see it is there.
--   * The creator starts the work. From then on the company can no longer take
--     the money back on its own: a cancel opens a dispute for an admin.
--   * When the company confirms the ad was delivered, the escrow is released:
--     the creator's wallet receives the amount minus the creator's fee, and the
--     platform keeps both fees.
--   * If the deal is cancelled before work started, the whole amount, fee
--     included, returns to the company's wallet.
--   * A creator asks to withdraw; an admin pays it out by hand and marks it.
--
-- Safety properties, all enforced here and not in the app:
--   * Integer cents only. No floats anywhere.
--   * Every balance change is one transaction that locks the rows it touches
--     (always in the same order) and appends to `wallet_entries`, an
--     append-only ledger. A wallet's balance always equals the sum of its
--     ledger deltas (checked in supabase/tests/wallet_escrow_test.sql).
--   * `authenticated` has SELECT on its own rows only. Every write is a
--     SECURITY DEFINER function executable by `service_role` only, so the
--     browser cannot move money by calling PostgREST, the same boundary 0022
--     drew for deal_chats and messages.
--   * Fees are passed in by the server from one constants file and bounded here
--     (0–15 % each), so a bug upstream cannot take 100 %.
--
-- NOT APPLIED anywhere. Apply to a throwaway stack first and run
-- supabase/tests/wallet_escrow_test.sql.
--
-- Rollback (only while no money has moved):
--   drop function if exists public.wallet_resolve_withdrawal(uuid, uuid, text, text);
--   drop function if exists public.wallet_request_withdrawal(uuid, bigint, text, text);
--   drop function if exists public.wallet_refund_deal(uuid, uuid);
--   drop function if exists public.wallet_release_deal(uuid, uuid);
--   drop function if exists public.wallet_start_work(uuid, uuid);
--   drop function if exists public.wallet_fund_deal(uuid, uuid, bigint, integer, integer);
--   drop function if exists public.wallet_admin_credit(uuid, uuid, bigint, text);
--   drop table if exists public.withdrawal_requests, public.wallet_entries,
--     public.deal_escrows, public.wallets;

create table if not exists public.wallets (
  profile_id uuid primary key references public.profiles(id) on delete restrict,
  available_cents bigint not null default 0 check (available_cents >= 0),
  held_cents bigint not null default 0 check (held_cents >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.deal_escrows (
  id uuid primary key default gen_random_uuid(),
  deal_chat_id uuid not null references public.deal_chats(id) on delete restrict,
  company_id uuid not null references public.profiles(id) on delete restrict,
  creator_id uuid not null references public.profiles(id) on delete restrict,
  amount_cents bigint not null check (amount_cents > 0),
  company_fee_cents bigint not null check (company_fee_cents >= 0),
  creator_fee_cents bigint not null check (creator_fee_cents >= 0),
  status text not null default 'held' check (status in ('held', 'released', 'refunded')),
  work_started_at timestamptz,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles(id)
);
-- One live escrow per deal; a refunded deal can be funded again.
create unique index if not exists deal_escrows_one_held_per_deal
  on public.deal_escrows (deal_chat_id) where status = 'held';
create index if not exists deal_escrows_company_idx on public.deal_escrows (company_id, created_at desc);
create index if not exists deal_escrows_creator_idx on public.deal_escrows (creator_id, created_at desc);

create table if not exists public.withdrawal_requests (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete restrict,
  amount_cents bigint not null check (amount_cents > 0),
  method text not null check (method in ('instapay', 'vodafone_cash', 'paypal', 'bank_transfer')),
  details text not null check (char_length(details) between 3 and 200),
  status text not null default 'pending' check (status in ('pending', 'paid', 'rejected')),
  admin_note text check (admin_note is null or char_length(admin_note) <= 500),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles(id)
);
create index if not exists withdrawal_requests_creator_idx on public.withdrawal_requests (creator_id, created_at desc);
create index if not exists withdrawal_requests_pending_idx on public.withdrawal_requests (created_at) where status = 'pending';

-- Append-only. profile_id is NULL for the platform's own revenue rows.
create table if not exists public.wallet_entries (
  id bigint generated always as identity primary key,
  profile_id uuid references public.profiles(id) on delete restrict,
  kind text not null check (kind in (
    'deposit', 'escrow_hold', 'escrow_refund', 'escrow_release', 'platform_fee',
    'withdrawal_request', 'withdrawal_paid', 'withdrawal_rejected'
  )),
  available_delta bigint not null default 0,
  held_delta bigint not null default 0,
  deal_chat_id uuid references public.deal_chats(id) on delete restrict,
  escrow_id uuid references public.deal_escrows(id) on delete restrict,
  withdrawal_id uuid references public.withdrawal_requests(id) on delete restrict,
  note text check (note is null or char_length(note) <= 500),
  actor_id uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index if not exists wallet_entries_profile_idx on public.wallet_entries (profile_id, id desc);

-- No update or delete on the ledger, for anyone, including the service role's
-- own functions: a correction is a new, opposite entry.
create or replace function private.wallet_entries_immutable()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'wallet:ledger_is_append_only';
end $$;
drop trigger if exists wallet_entries_no_change on public.wallet_entries;
create trigger wallet_entries_no_change
  before update or delete on public.wallet_entries
  for each row execute function private.wallet_entries_immutable();

-- ---------------------------------------------------------------------------
-- RLS: a person reads their own money, nothing else, and writes nothing.
-- ---------------------------------------------------------------------------
alter table public.wallets enable row level security;
alter table public.deal_escrows enable row level security;
alter table public.withdrawal_requests enable row level security;
alter table public.wallet_entries enable row level security;

revoke all on public.wallets, public.deal_escrows, public.withdrawal_requests, public.wallet_entries from anon, authenticated;
grant select on public.wallets, public.deal_escrows, public.withdrawal_requests, public.wallet_entries to authenticated;

drop policy if exists wallets_select_own on public.wallets;
create policy wallets_select_own on public.wallets for select to authenticated
  using (profile_id = (select auth.uid()));
drop policy if exists escrows_select_party on public.deal_escrows;
create policy escrows_select_party on public.deal_escrows for select to authenticated
  using (company_id = (select auth.uid()) or creator_id = (select auth.uid()));
drop policy if exists withdrawals_select_own on public.withdrawal_requests;
create policy withdrawals_select_own on public.withdrawal_requests for select to authenticated
  using (creator_id = (select auth.uid()));
drop policy if exists entries_select_own on public.wallet_entries;
create policy entries_select_own on public.wallet_entries for select to authenticated
  using (profile_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Round-half-up integer percentage: bps of 10 000.
create or replace function public.wallet_fee_cents(p_amount bigint, p_bps integer)
returns bigint language sql immutable set search_path = '' as $$
  select ((p_amount * p_bps::bigint) + 5000) / 10000
$$;

-- Make sure a wallet row exists, then lock it. Callers lock in ascending
-- profile id order when they need two, so two transfers can never deadlock.
create or replace function private.wallet_lock(p_profile uuid)
returns public.wallets language plpgsql security definer set search_path = '' as $$
declare w public.wallets;
begin
  insert into public.wallets (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into w from public.wallets where profile_id = p_profile for update;
  return w;
end $$;

create or replace function private.wallet_active_profile(p_id uuid, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.profiles
     where id = p_id and role = p_role and account_status = 'active' and banned_at is null
  ) then
    raise exception 'wallet:not_allowed';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 1. Admin records a top-up for a company.
-- ---------------------------------------------------------------------------
create or replace function public.wallet_admin_credit(p_admin uuid, p_company uuid, p_amount bigint, p_note text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare w public.wallets;
begin
  perform private.wallet_active_profile(p_admin, 'admin');
  perform private.wallet_active_profile(p_company, 'company');
  if p_amount is null or p_amount < 100 or p_amount > 100000000 then raise exception 'wallet:bad_amount'; end if;

  w := private.wallet_lock(p_company);
  update public.wallets set available_cents = available_cents + p_amount, updated_at = now()
   where profile_id = p_company returning * into w;
  insert into public.wallet_entries (profile_id, kind, available_delta, note, actor_id)
  values (p_company, 'deposit', p_amount, left(p_note, 500), p_admin);
  return w.available_cents;
end $$;

-- ---------------------------------------------------------------------------
-- 2. The company funds an agreed deal: available -> held.
-- ---------------------------------------------------------------------------
create or replace function public.wallet_fund_deal(
  p_chat uuid, p_company uuid, p_amount bigint, p_company_bps integer, p_creator_bps integer
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  c public.deal_chats;
  w public.wallets;
  v_company_fee bigint; v_creator_fee bigint; v_total bigint; v_id uuid;
begin
  perform private.wallet_active_profile(p_company, 'company');
  if p_amount is null or p_amount < 100 or p_amount > 100000000 then raise exception 'wallet:bad_amount'; end if;
  if p_company_bps not between 0 and 1500 or p_creator_bps not between 0 and 1500 then raise exception 'wallet:bad_fee'; end if;

  select * into c from public.deal_chats where id = p_chat for update;
  if not found or c.company_id is distinct from p_company then raise exception 'wallet:not_allowed'; end if;
  if c.deal_status <> 'agreed' then raise exception 'wallet:deal_not_agreed'; end if;
  if exists (select 1 from public.deal_escrows where deal_chat_id = p_chat and status = 'held') then
    raise exception 'wallet:already_funded';
  end if;

  v_company_fee := public.wallet_fee_cents(p_amount, p_company_bps);
  v_creator_fee := public.wallet_fee_cents(p_amount, p_creator_bps);
  v_total := p_amount + v_company_fee;

  w := private.wallet_lock(p_company);
  if w.available_cents < v_total then raise exception 'wallet:insufficient_funds'; end if;

  update public.wallets
     set available_cents = available_cents - v_total, held_cents = held_cents + v_total, updated_at = now()
   where profile_id = p_company;

  insert into public.deal_escrows (deal_chat_id, company_id, creator_id, amount_cents, company_fee_cents, creator_fee_cents)
  values (p_chat, p_company, c.creator_id, p_amount, v_company_fee, v_creator_fee) returning id into v_id;

  insert into public.wallet_entries (profile_id, kind, available_delta, held_delta, deal_chat_id, escrow_id, actor_id)
  values (p_company, 'escrow_hold', -v_total, v_total, p_chat, v_id, p_company);
  return v_id;
end $$;

-- ---------------------------------------------------------------------------
-- 3. The creator confirms work has started: the company can no longer cancel
--    on its own.
-- ---------------------------------------------------------------------------
create or replace function public.wallet_start_work(p_chat uuid, p_creator uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare e public.deal_escrows;
begin
  perform private.wallet_active_profile(p_creator, 'creator');
  select * into e from public.deal_escrows where deal_chat_id = p_chat and status = 'held' for update;
  if not found or e.creator_id <> p_creator then raise exception 'wallet:not_allowed'; end if;
  if e.work_started_at is not null then return; end if;
  update public.deal_escrows set work_started_at = now() where id = e.id;
end $$;

-- ---------------------------------------------------------------------------
-- 4. Release: the company confirms delivery (or an admin settles a dispute).
-- ---------------------------------------------------------------------------
create or replace function public.wallet_release_deal(p_chat uuid, p_actor uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  e public.deal_escrows; a public.profiles; v_total bigint; v_creator_gets bigint;
begin
  select * into a from public.profiles where id = p_actor and account_status = 'active' and banned_at is null;
  if not found then raise exception 'wallet:not_allowed'; end if;

  select * into e from public.deal_escrows where deal_chat_id = p_chat and status = 'held' for update;
  if not found then raise exception 'wallet:not_funded'; end if;
  if not (a.role = 'admin' or (a.role = 'company' and e.company_id = p_actor)) then raise exception 'wallet:not_allowed'; end if;

  v_total := e.amount_cents + e.company_fee_cents;
  v_creator_gets := e.amount_cents - e.creator_fee_cents;
  if v_creator_gets < 0 then raise exception 'wallet:bad_fee'; end if;

  -- Lock both wallets in id order.
  if e.company_id < e.creator_id then
    perform private.wallet_lock(e.company_id); perform private.wallet_lock(e.creator_id);
  else
    perform private.wallet_lock(e.creator_id); perform private.wallet_lock(e.company_id);
  end if;

  update public.wallets set held_cents = held_cents - v_total, updated_at = now() where profile_id = e.company_id;
  update public.wallets set available_cents = available_cents + v_creator_gets, updated_at = now() where profile_id = e.creator_id;

  insert into public.wallet_entries (profile_id, kind, held_delta, deal_chat_id, escrow_id, actor_id)
  values (e.company_id, 'escrow_release', -v_total, p_chat, e.id, p_actor);
  insert into public.wallet_entries (profile_id, kind, available_delta, deal_chat_id, escrow_id, actor_id)
  values (e.creator_id, 'escrow_release', v_creator_gets, p_chat, e.id, p_actor);
  insert into public.wallet_entries (profile_id, kind, available_delta, deal_chat_id, escrow_id, actor_id, note)
  values (null, 'platform_fee', e.company_fee_cents + e.creator_fee_cents, p_chat, e.id, p_actor, 'company fee + creator fee');

  update public.deal_escrows set status = 'released', resolved_at = now(), resolved_by = p_actor where id = e.id;
  update public.deal_chats set deal_status = 'paid' where id = p_chat;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Refund. Returns 'refunded', or 'disputed' when a company tries to cancel
--    after the creator has started: the money stays held and an admin decides.
-- ---------------------------------------------------------------------------
create or replace function public.wallet_refund_deal(p_chat uuid, p_actor uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare e public.deal_escrows; a public.profiles; v_total bigint;
begin
  select * into a from public.profiles where id = p_actor and account_status = 'active' and banned_at is null;
  if not found then raise exception 'wallet:not_allowed'; end if;

  select * into e from public.deal_escrows where deal_chat_id = p_chat and status = 'held' for update;
  if not found then raise exception 'wallet:not_funded'; end if;
  if not (a.role = 'admin' or (a.role = 'creator' and e.creator_id = p_actor) or (a.role = 'company' and e.company_id = p_actor)) then
    raise exception 'wallet:not_allowed';
  end if;

  if a.role = 'company' and e.work_started_at is not null then
    update public.deal_chats set deal_status = 'disputed' where id = p_chat and deal_status <> 'paid';
    return 'disputed';
  end if;

  v_total := e.amount_cents + e.company_fee_cents;
  perform private.wallet_lock(e.company_id);
  update public.wallets
     set held_cents = held_cents - v_total, available_cents = available_cents + v_total, updated_at = now()
   where profile_id = e.company_id;
  insert into public.wallet_entries (profile_id, kind, available_delta, held_delta, deal_chat_id, escrow_id, actor_id)
  values (e.company_id, 'escrow_refund', v_total, -v_total, p_chat, e.id, p_actor);
  update public.deal_escrows set status = 'refunded', resolved_at = now(), resolved_by = p_actor where id = e.id;
  return 'refunded';
end $$;

-- ---------------------------------------------------------------------------
-- 6. Withdrawals.
-- ---------------------------------------------------------------------------
create or replace function public.wallet_request_withdrawal(p_creator uuid, p_amount bigint, p_method text, p_details text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare w public.wallets; v_id uuid;
begin
  perform private.wallet_active_profile(p_creator, 'creator');
  if p_amount is null or p_amount < 1000 or p_amount > 100000000 then raise exception 'wallet:bad_amount'; end if;
  if p_method not in ('instapay', 'vodafone_cash', 'paypal', 'bank_transfer') then raise exception 'wallet:bad_method'; end if;
  if p_details is null or char_length(btrim(p_details)) < 3 or char_length(p_details) > 200 then raise exception 'wallet:bad_details'; end if;

  w := private.wallet_lock(p_creator);
  if w.available_cents < p_amount then raise exception 'wallet:insufficient_funds'; end if;

  update public.wallets
     set available_cents = available_cents - p_amount, held_cents = held_cents + p_amount, updated_at = now()
   where profile_id = p_creator;
  insert into public.withdrawal_requests (creator_id, amount_cents, method, details)
  values (p_creator, p_amount, p_method, btrim(p_details)) returning id into v_id;
  insert into public.wallet_entries (profile_id, kind, available_delta, held_delta, withdrawal_id, actor_id)
  values (p_creator, 'withdrawal_request', -p_amount, p_amount, v_id, p_creator);
  return v_id;
end $$;

create or replace function public.wallet_resolve_withdrawal(p_admin uuid, p_id uuid, p_outcome text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.withdrawal_requests;
begin
  perform private.wallet_active_profile(p_admin, 'admin');
  if p_outcome not in ('paid', 'rejected') then raise exception 'wallet:bad_outcome'; end if;

  select * into r from public.withdrawal_requests where id = p_id for update;
  if not found then raise exception 'wallet:not_found'; end if;
  if r.status <> 'pending' then raise exception 'wallet:already_resolved'; end if;

  perform private.wallet_lock(r.creator_id);
  if p_outcome = 'paid' then
    update public.wallets set held_cents = held_cents - r.amount_cents, updated_at = now() where profile_id = r.creator_id;
    insert into public.wallet_entries (profile_id, kind, held_delta, withdrawal_id, actor_id, note)
    values (r.creator_id, 'withdrawal_paid', -r.amount_cents, r.id, p_admin, left(p_note, 500));
  else
    update public.wallets
       set held_cents = held_cents - r.amount_cents, available_cents = available_cents + r.amount_cents, updated_at = now()
     where profile_id = r.creator_id;
    insert into public.wallet_entries (profile_id, kind, available_delta, held_delta, withdrawal_id, actor_id, note)
    values (r.creator_id, 'withdrawal_rejected', r.amount_cents, -r.amount_cents, r.id, p_admin, left(p_note, 500));
  end if;
  update public.withdrawal_requests
     set status = p_outcome, admin_note = left(p_note, 500), resolved_at = now(), resolved_by = p_admin
   where id = r.id;
end $$;

-- ---------------------------------------------------------------------------
-- Execution: service_role only.
-- ---------------------------------------------------------------------------
revoke all on function public.wallet_admin_credit(uuid, uuid, bigint, text) from public, anon, authenticated;
revoke all on function public.wallet_fund_deal(uuid, uuid, bigint, integer, integer) from public, anon, authenticated;
revoke all on function public.wallet_start_work(uuid, uuid) from public, anon, authenticated;
revoke all on function public.wallet_release_deal(uuid, uuid) from public, anon, authenticated;
revoke all on function public.wallet_refund_deal(uuid, uuid) from public, anon, authenticated;
revoke all on function public.wallet_request_withdrawal(uuid, bigint, text, text) from public, anon, authenticated;
revoke all on function public.wallet_resolve_withdrawal(uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function private.wallet_lock(uuid) from public, anon, authenticated;
revoke all on function private.wallet_active_profile(uuid, text) from public, anon, authenticated;
grant execute on function public.wallet_admin_credit(uuid, uuid, bigint, text) to service_role;
grant execute on function public.wallet_fund_deal(uuid, uuid, bigint, integer, integer) to service_role;
grant execute on function public.wallet_start_work(uuid, uuid) to service_role;
grant execute on function public.wallet_release_deal(uuid, uuid) to service_role;
grant execute on function public.wallet_refund_deal(uuid, uuid) to service_role;
grant execute on function public.wallet_request_withdrawal(uuid, bigint, text, text) to service_role;
grant execute on function public.wallet_resolve_withdrawal(uuid, uuid, text, text) to service_role;
grant execute on function public.wallet_fee_cents(bigint, integer) to service_role;
