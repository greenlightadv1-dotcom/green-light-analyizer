-- 0057 — consent to the Terms of Use and the Privacy Policy (owner request,
-- 2026-12-23).
--
-- New accounts tick an unticked "I agree to the Terms of Use and the Privacy
-- Policy" box before they are created (email form, Google, Apple, activation
-- link). Every existing account is asked once, on its next visit, before it
-- can use the product (lib/terms-consent.ts, lib/auth.ts).
--
--   terms_acceptances   one row per acceptance: who, when, which versions of
--                       each document, how (signup_email, signup_google,
--                       signup_apple, activation, prompt) and in which
--                       language. Append-only record for audit. Service role
--                       only.
--   profiles.*          the versions the account last accepted, which the
--                       once-on-next-visit check reads. Server-written only.
--
-- No IP address or device is kept: the time, the versions and the method are
-- enough to show what was agreed, and keep less personal data.
--
-- Until this is applied, nobody is asked and the code records nothing (logged).

create table if not exists public.terms_acceptances (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  terms_version text not null,
  privacy_version text not null,
  method text not null check (method in ('signup_email', 'signup_google', 'signup_apple', 'activation', 'prompt')),
  language text check (language in ('ar', 'en')),
  accepted_at timestamptz not null default now()
);
create index if not exists terms_acceptances_profile_recent on public.terms_acceptances (profile_id, accepted_at desc);

alter table public.terms_acceptances enable row level security;
revoke all on public.terms_acceptances from public, anon, authenticated;
grant select, insert on public.terms_acceptances to service_role;
grant usage on sequence public.terms_acceptances_id_seq to service_role;

alter table public.profiles add column if not exists terms_accepted_version text;
alter table public.profiles add column if not exists privacy_accepted_version text;
alter table public.profiles add column if not exists terms_accepted_at timestamptz;

-- Server-written only: an account cannot mark itself as having agreed.
revoke update (terms_accepted_version, privacy_accepted_version, terms_accepted_at) on public.profiles from authenticated;
