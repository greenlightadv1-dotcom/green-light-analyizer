-- ===========================================================================
-- 0066 — The creator's voice, learnt from their own videos (owner-requested,
-- 2026-12-28). CLAUDE.md §52.
--
-- WHAT
--   * creator_voice_samples: the TEXT of the first ~90 seconds of a video the
--     creator uploaded, transcribed by Groq's Whisper (lib/style/transcribe.ts).
--     The sound itself is never stored: the browser keeps only the first 90
--     seconds, the server sends them to Groq and discards them. Contact details
--     are masked. At most 5 per creator (trigger). consented_at records the
--     creator ticking the consent box for that upload.
--   * creator_voice_profiles: what the AI learnt from those samples (hook type,
--     opening lines, dialect and slang, pace, humour, segments, ending, call to
--     action) plus three real openings word for word. One row per creator; the
--     creator can edit or delete it.
--
-- ACCESS
--   Service role only (RLS on, no policy, no grants to anon/authenticated).
--   The creator reads, edits and deletes through the server.
--
-- ACCOUNT CLOSURE
--   As 0047, 0063, 0064: a trigger deletes the rows when the profile is closed.
--
-- PREREQUISITES 0001 (profiles), 0044.
-- IDEMPOTENT. NOT APPLIED until the owner says yes.
--
-- ROLLBACK (deletes every sample and learnt voice; ask first):
--   drop trigger if exists creator_voice_purge_on_close on public.profiles;
--   drop function if exists private.purge_creator_voice_on_close();
--   drop table if exists public.creator_voice_profiles;
--   drop table if exists public.creator_voice_samples;
--   drop function if exists private.check_creator_voice();
--   drop function if exists private.check_creator_voice_samples_cap();
-- ===========================================================================

create table if not exists public.creator_voice_samples (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  label text not null default '' check (char_length(label) <= 120),
  transcript text not null check (char_length(transcript) between 1 and 4000),
  seconds numeric(6, 2) check (seconds is null or (seconds > 0 and seconds <= 120)),
  language text check (language is null or char_length(language) <= 40),
  consented_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists creator_voice_samples_user_idx on public.creator_voice_samples (user_id, created_at desc);

create table if not exists public.creator_voice_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  voice jsonb not null check (jsonb_typeof(voice) = 'object' and octet_length(voice::text) <= 16384),
  source text not null default 'learnt' check (source in ('learnt', 'edited')),
  updated_at timestamptz not null default now()
);

-- Creators only.
create or replace function private.check_creator_voice()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles p where p.id = new.user_id and p.role = 'creator') then
    raise exception 'creator_voice:not_creator';
  end if;
  return new;
end;
$$;
revoke all on function private.check_creator_voice() from public, anon, authenticated;

-- At most 5 samples per creator.
create or replace function private.check_creator_voice_samples_cap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.creator_voice_samples s where s.user_id = new.user_id) >= 5 then
    raise exception 'creator_voice:too_many';
  end if;
  return new;
end;
$$;
revoke all on function private.check_creator_voice_samples_cap() from public, anon, authenticated;

drop trigger if exists creator_voice_samples_check on public.creator_voice_samples;
create trigger creator_voice_samples_check
  before insert on public.creator_voice_samples
  for each row execute function private.check_creator_voice();

drop trigger if exists creator_voice_samples_cap on public.creator_voice_samples;
create trigger creator_voice_samples_cap
  before insert on public.creator_voice_samples
  for each row execute function private.check_creator_voice_samples_cap();

drop trigger if exists creator_voice_profiles_check on public.creator_voice_profiles;
create trigger creator_voice_profiles_check
  before insert or update on public.creator_voice_profiles
  for each row execute function private.check_creator_voice();

alter table public.creator_voice_samples enable row level security;
alter table public.creator_voice_profiles enable row level security;
revoke all on public.creator_voice_samples from public, anon, authenticated;
revoke all on public.creator_voice_profiles from public, anon, authenticated;
revoke all on public.creator_voice_samples from service_role;
revoke all on public.creator_voice_profiles from service_role;
grant select, insert, delete on public.creator_voice_samples to service_role;
grant select, insert, update, delete on public.creator_voice_profiles to service_role;

create or replace function private.purge_creator_voice_on_close()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.creator_voice_samples where user_id = new.id;
  delete from public.creator_voice_profiles where user_id = new.id;
  return new;
end;
$$;
revoke all on function private.purge_creator_voice_on_close() from public, anon, authenticated;

drop trigger if exists creator_voice_purge_on_close on public.profiles;
create trigger creator_voice_purge_on_close
  after update of banned_reason on public.profiles
  for each row
  when (new.banned_reason = 'account_closed' and old.banned_reason is distinct from 'account_closed')
  execute function private.purge_creator_voice_on_close();

comment on table public.creator_voice_samples is
  'Text of the first ~90 s of a creator''s own video, transcribed with consent (0066). Never the sound. At most 5. Service role only. Deleted when the account is closed.';
comment on table public.creator_voice_profiles is
  'How a creator talks, learnt from their samples (0066), with three real openings. Editable. Service role only. Deleted when the account is closed.';
