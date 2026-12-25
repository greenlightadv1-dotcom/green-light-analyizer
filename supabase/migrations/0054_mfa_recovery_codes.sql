-- 0054 — two-factor recovery codes (owner-requested, 2026-12-22).
--
-- When two-factor sign-in is turned on, the person gets ten one-time codes.
-- One code on the sign-in's code page turns two-factor off for that account,
-- so a lost phone does not lock anyone out. Only a keyed hash of each code is
-- kept (lib/auth/recovery-codes.ts); the table is service-role only.
--
-- NOT APPLIED anywhere. The app tolerates the table being absent: two-factor
-- still turns on, just without codes.

create table if not exists public.mfa_recovery_codes (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  code_hash text not null,
  created_at timestamptz not null default now(),
  used_at timestamptz
);
create unique index if not exists mfa_recovery_codes_profile_hash on public.mfa_recovery_codes (profile_id, code_hash);

alter table public.mfa_recovery_codes enable row level security;
revoke all on public.mfa_recovery_codes from public, anon, authenticated;
grant select, insert, update, delete on public.mfa_recovery_codes to service_role;
