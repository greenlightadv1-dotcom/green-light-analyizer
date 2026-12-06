-- 0049 — email ownership proof for self-opened accounts.
--
-- /get-started creates the auth user with email_confirm true, so nothing proved
-- the applicant controls the address. The applicant now confirms a 6-digit code
-- emailed to primary_email as a step of the verification flow, and a case with
-- no access_request_id cannot be submitted until profiles.email_verified_at is
-- set. Admin-created accounts have no case and are unaffected.
--
-- NOT APPLIED anywhere. Test on a throwaway stack first.

alter table public.profiles add column if not exists email_verified_at timestamptz;
-- Accounts that already work were vetted before this existed.
update public.profiles set email_verified_at = coalesce(email_verified_at, now())
 where coalesce(account_status, 'active') = 'active';

create table if not exists public.email_verification_codes (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  email text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0,
  sent_at timestamptz not null default now()
);
alter table public.email_verification_codes enable row level security;
revoke all on public.email_verification_codes from public, anon, authenticated;
grant select, insert, update, delete on public.email_verification_codes to service_role;

-- profiles.email_verified_at is server-written only.
revoke update (email_verified_at) on public.profiles from authenticated;

create or replace function private.verification_submit_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_docs text[];
  v_flag_ids bigint[];
  v_raisers uuid[];
  v_unattributed boolean;
  v_latest timestamptz;
  v_note bigint;
begin
  if new.status = 'submitted' and old.status <> 'submitted' then
    if new.access_request_id is not null and not exists (
        select 1 from public.access_requests
         where id = new.access_request_id and email_verified_at is not null) then
      raise exception 'verification:email_unverified';
    end if;
    -- 0049: self-opened accounts prove the address on the profile instead.
    if new.access_request_id is null and new.profile_id is not null and not exists (
        select 1 from public.profiles
         where id = new.profile_id and email_verified_at is not null) then
      raise exception 'verification:email_unverified';
    end if;
    select coalesce(array_agg(doc_type), '{}') into v_docs
      from public.verification_documents where case_id = new.id and removed_at is null;
    if new.kind = 'representative' and not (v_docs @> array['selfie', 'id_front', 'id_back']) then
      raise exception 'verification:documents_missing';
    end if;
    if new.kind = 'creator_kyc' and new.access_request_id is not null and not (v_docs @> array['profile_photo']) then
      raise exception 'verification:documents_missing';
    end if;
  end if;

  if new.status = 'approved' and old.status <> 'approved' then
    select coalesce(array_agg(id order by id), '{}'),
           coalesce(array_agg(distinct raised_by) filter (where raised_by is not null), '{}'),
           bool_or(raised_by is null),
           max(raised_at)
      into v_flag_ids, v_raisers, v_unattributed, v_latest
      from private.verification_applicable_flags(new.id);
    if cardinality(v_flag_ids) > 0 then
      if new.reviewed_by is null or coalesce(current_setting('gl.verification_actor', true), '') <> new.reviewed_by::text then
        raise exception 'verification:approval_requires_transition';
      end if;
      if new.reviewed_by = any (v_raisers) then
        raise exception 'verification:second_reviewer_required';
      end if;
      select n.id into v_note from public.verification_notes n
       where n.case_id = new.id and n.author_id = new.reviewed_by and n.kind = 'note' and n.created_at > v_latest
       order by n.id desc limit 1;
      if v_note is null then
        raise exception 'verification:enhanced_review_note_required';
      end if;
      insert into public.verification_flag_approvals (case_id, flag_ids, flagged_by, approved_by, justification_note_id)
      values (new.id, v_flag_ids, v_raisers, new.reviewed_by, v_note);
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.verification_submit_guard() from public, anon, authenticated;
drop trigger if exists verification_submit_guard on public.verification_cases;
create trigger verification_submit_guard
  before update of status on public.verification_cases
  for each row execute function private.verification_submit_guard();
