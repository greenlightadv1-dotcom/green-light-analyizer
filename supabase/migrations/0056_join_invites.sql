-- 0056 — invite a creator or a company to join (owner-requested, 2026-12-22).
--
-- A signed-in member can invite one person at a time, by an address they type,
-- to apply on Green Light. The email goes from the platform's own sending
-- address, so two tables keep it from being used for spam:
--
--   join_invites       one row per email invite that was sent. Used for
--                      "one invite to the same address every 30 days, whoever
--                      sends it" and as an audit trail. The address is never
--                      stored, only a keyed hash (lib/invites/rules.ts).
--   invite_opt_outs    addresses (as the same keyed hash) that pressed
--                      "Stop these invitations". No invite is emailed to them
--                      again.
--
-- WhatsApp invites only open WhatsApp on the sender's own phone with the
-- message filled in; nothing is sent or stored for them.
--
-- Both tables are service-role only. NOT APPLIED anywhere yet. Until it is,
-- email invites answer "not available yet"; WhatsApp invites still work.

create table if not exists public.join_invites (
  id bigint generated always as identity primary key,
  sender_id uuid references public.profiles(id) on delete set null,
  kind text not null check (kind in ('creator', 'company')),
  address_hash text not null,
  language text not null check (language in ('ar', 'en')),
  provider_id text,
  created_at timestamptz not null default now()
);
create index if not exists join_invites_address_recent on public.join_invites (address_hash, created_at desc);
create index if not exists join_invites_sender_recent on public.join_invites (sender_id, created_at desc);

create table if not exists public.invite_opt_outs (
  address_hash text primary key,
  created_at timestamptz not null default now()
);

alter table public.join_invites enable row level security;
alter table public.invite_opt_outs enable row level security;
revoke all on public.join_invites from public, anon, authenticated;
revoke all on public.invite_opt_outs from public, anon, authenticated;
grant select, insert, update, delete on public.join_invites to service_role;
grant select, insert, update, delete on public.invite_opt_outs to service_role;
