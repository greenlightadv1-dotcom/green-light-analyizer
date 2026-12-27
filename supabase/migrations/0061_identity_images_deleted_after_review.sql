-- 0061_identity_images_deleted_after_review.sql
--
-- WHY: the owner's decision in the legal channel (2026-12-26): identity
--   verification stays (ID front and back and a selfie, for creators and
--   company representatives), because it is what lets companies trust a
--   creator; but the images are deleted as soon as the review is decided,
--   approved or rejected, and only the result is kept (verified or not, and
--   when). The applicant also gives a separate, explicit consent before the
--   camera opens.
--
-- WHAT:
--   1. verification_cases.identity_consent_at: when the applicant agreed to
--      the identity images being collected (written by the upload route on
--      the first identity image, never by the applicant directly).
--   2. The purge guard of 0040 also lets an identity image (selfie, id_front,
--      id_back) be marked purged once its case is approved or rejected, before
--      the 365 days. Every other document keeps the 365-day rule.
--   3. verification_identity_purge_mark(doc): marks one identity image of a
--      decided case purged and returns its object name, so the server deletes
--      exactly that file. Then 0040's verification_purge_confirm records the
--      deletion; a failed deletion is retried by the daily retention cron,
--      which already retries every marked, unconfirmed document.
--
-- NOT DONE HERE: nothing is deleted by this migration. The identity images of
--   cases decided before it (4 selfies, 4 ID fronts and 4 ID backs on the live
--   database on 2026-12-26) stay until the owner decides what to do with them;
--   the app deletes images only for a case it has just decided.
--
-- WHO: service_role only, like 0040's purge functions.
-- IDEMPOTENT.
-- ROLLBACK:
--   drop function if exists public.verification_identity_purge_mark(uuid);
--   re-run 0040's private.verification_documents_purge_guard();
--   drop function if exists private.verification_identity_purge_due(uuid);
--   alter table public.verification_cases drop column if exists identity_consent_at;

alter table public.verification_cases
  add column if not exists identity_consent_at timestamptz;

comment on column public.verification_cases.identity_consent_at is
  'When the applicant agreed to the identity images (ID and selfie) being collected for this check (0061). Written by the server only.';

-- An identity image whose case has been decided may be deleted now.
create or replace function private.verification_identity_purge_due(p_doc uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select d.doc_type in ('selfie', 'id_front', 'id_back') and c.status in ('approved', 'rejected')
      from public.verification_documents d
      join public.verification_cases c on c.id = d.case_id
     where d.id = p_doc), false)
$$;
revoke all on function private.verification_identity_purge_due(uuid) from public, anon, authenticated;

-- 0040's guard, with one more case in which a document may be marked purged.
create or replace function private.verification_documents_purge_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.purged_at is not null and new.purged_at is distinct from old.purged_at then
    raise exception 'retention:immutable';
  end if;
  if new.purged_at is not null and old.purged_at is null
     and not private.verification_purge_due(new.case_id)
     -- 0061: identity images go as soon as the review is decided.
     and not private.verification_identity_purge_due(new.id) then
    raise exception 'retention:not_due';
  end if;
  if new.purge_confirmed_at is not null and new.purged_at is null then
    raise exception 'retention:not_marked';
  end if;
  return new;
end;
$$;
revoke all on function private.verification_documents_purge_guard() from public, anon, authenticated;

create or replace function public.verification_identity_purge_mark(p_doc uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.verification_documents%rowtype;
begin
  select * into d from public.verification_documents where id = p_doc for update;
  if not found then raise exception 'retention:not_found'; end if;
  if d.purged_at is not null then return d.storage_path; end if;  -- a retry
  if d.removed_at is not null then raise exception 'retention:not_found'; end if;
  perform 1 from public.verification_cases where id = d.case_id for update;
  if not private.verification_identity_purge_due(d.id) then raise exception 'retention:not_due'; end if;
  update public.verification_documents set removed_at = now(), purged_at = now() where id = d.id;
  insert into public.verification_events (case_id, actor_id, event, detail)
  values (d.case_id, null, 'document_purged', jsonb_build_object('doc_type', d.doc_type, 'reason', 'identity_after_review'));
  return d.storage_path;
end;
$$;
revoke all on function public.verification_identity_purge_mark(uuid) from public, anon, authenticated;
grant execute on function public.verification_identity_purge_mark(uuid) to service_role;
