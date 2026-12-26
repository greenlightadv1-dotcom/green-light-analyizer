-- 0061 — no selfie or ID photos at submission (legal review, 2026-12-26).
--
-- The legal review found that creators' and representatives' selfies and ID
-- photos were collected without being named in the Privacy Policy, and that a
-- creator's platform connection (OAuth) already proves the channel is theirs.
-- The app no longer asks for them (lib/verification/rules.ts: the identity
-- camera step and the ID number field are gone). This migration removes the
-- same requirement in the database, which would otherwise refuse to submit a
-- case without them:
--
--   verification_transition('submit')  0041's body, without the creator_kyc
--                                      selfie / id_front / id_back check.
--   verification_submit_guard()        0049's body, without the representative
--                                      selfie / id_front / id_back check.
--
-- Everything else in both functions is unchanged, including the company
-- documents (commercial register, tax card, authorization letter), the
-- representative's authorization letter, email proof and the flagged-approval
-- rules. No table changes and nothing is deleted: images already stored stay
-- until the 365-day retention purge (0040), or until the owner decides
-- otherwise.
--
-- Apply BEFORE merging the app change: without it, a creator who reaches the
-- review step is refused with verification:documents_missing.

create or replace function public.verification_transition(
  p_actor uuid, p_case uuid, p_action text, p_note text default null, p_company uuid default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.verification_cases%rowtype;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_docs text[];
begin
  -- 0041: the one sanctioned path. The approval guard trusts reviewed_by only
  -- when it equals the actor recorded here, for this transaction.
  perform set_config('gl.verification_actor', coalesce(p_actor::text, ''), true);
  select * into c from public.verification_cases where id = p_case for update;
  if not found then raise exception 'verification:not_found'; end if;

  if p_action = 'submit' then
    if c.profile_id is null then
      if p_actor is not null then raise exception 'verification:not_found'; end if;
    elsif p_actor is distinct from c.profile_id then
      raise exception 'verification:not_found';
    end if;
    if c.status not in ('draft', 'needs_info') then raise exception 'verification:invalid_state'; end if;
    select coalesce(array_agg(doc_type), '{}') into v_docs
      from public.verification_documents where case_id = c.id and removed_at is null;
    -- 0061: a creator no longer needs a selfie or ID photos to submit.
    if c.kind = 'company_kyb' and not (v_docs @> array['commercial_register', 'tax_card', 'authorization_letter']) then
      raise exception 'verification:documents_missing';
    end if;
    if c.kind = 'representative' and not (v_docs @> array['authorization_letter']) then
      raise exception 'verification:documents_missing';
    end if;
    update public.verification_cases
       set status = 'submitted', submitted_at = now(), info_request = null, updated_at = now()
     where id = c.id;
    insert into public.verification_events (case_id, actor_id, event) values (c.id, p_actor, 'submitted');
    return 'submitted';
  end if;

  if p_actor is null or not private.is_verification_reviewer(p_actor) or p_actor is not distinct from c.profile_id then
    raise exception 'verification:not_allowed';
  end if;

  if p_action = 'start_review' then
    if c.status <> 'submitted' then raise exception 'verification:invalid_state'; end if;
    update public.verification_cases set status = 'under_review', updated_at = now() where id = c.id;
    insert into public.verification_events (case_id, actor_id, event) values (c.id, p_actor, 'review_started');
    return 'under_review';

  elsif p_action = 'request_info' then
    if c.status not in ('submitted', 'under_review') then raise exception 'verification:invalid_state'; end if;
    if v_note is null then raise exception 'verification:note_required'; end if;
    update public.verification_cases
       set status = 'needs_info', info_request = left(v_note, 1000), reviewed_by = p_actor, updated_at = now()
     where id = c.id;
    insert into public.verification_events (case_id, actor_id, event) values (c.id, p_actor, 'info_requested');
    return 'needs_info';

  elsif p_action = 'approve' then
    if c.status not in ('submitted', 'under_review') then raise exception 'verification:invalid_state'; end if;
    if c.kind = 'representative' then
      if p_company is null or not exists (select 1 from public.profiles where id = p_company and role = 'company') then
        raise exception 'verification:company_required';
      end if;
      if p_company is not distinct from c.profile_id then raise exception 'verification:company_required'; end if;
    end if;
    update public.verification_cases
       set status = 'approved', method = 'manual_document_review', decision_reason = left(v_note, 1000),
           company_profile_id = coalesce(p_company, company_profile_id),
           reviewed_by = p_actor, reviewed_at = now(), updated_at = now()
     where id = c.id;
    if c.profile_id is not null then
      update public.profiles set account_status = 'active'
       where id = c.profile_id and account_status = 'pending_verification';
      if c.kind = 'representative' then
        insert into public.company_members (member_id, company_id, member_role, created_by)
        values (c.profile_id, p_company, 'representative', p_actor)
        on conflict (member_id) do update set company_id = excluded.company_id, created_by = excluded.created_by
          where public.company_members.member_role = 'representative';
      end if;
    end if;
    -- An application's account is created only by activation_complete().
    insert into public.verification_events (case_id, actor_id, event, detail)
    values (c.id, p_actor, 'approved', jsonb_build_object('method', 'manual_document_review'));
    return 'approved';

  elsif p_action = 'reject' then
    if c.status not in ('submitted', 'under_review', 'needs_info') then raise exception 'verification:invalid_state'; end if;
    if v_note is null then raise exception 'verification:note_required'; end if;
    update public.verification_cases
       set status = 'rejected', decision_reason = left(v_note, 1000), reviewed_by = p_actor, reviewed_at = now(), updated_at = now()
     where id = c.id;
    if c.profile_id is not null then
      update public.profiles set account_status = 'rejected'
       where id = c.profile_id and account_status = 'pending_verification';
    end if;
    if c.access_request_id is not null then
      update public.access_requests set status = 'rejected', reviewed_by = p_actor, reviewed_at = now()
       where id = c.access_request_id and status = 'pending';
      update public.application_tokens set revoked_at = now()
       where access_request_id = c.access_request_id and revoked_at is null and completed_at is null;
    end if;
    insert into public.verification_events (case_id, actor_id, event) values (c.id, p_actor, 'rejected');
    return 'rejected';
  end if;

  raise exception 'verification:invalid_input';
end;
$$;
revoke all on function public.verification_transition(uuid, uuid, text, text, uuid) from public, anon, authenticated;
grant execute on function public.verification_transition(uuid, uuid, text, text, uuid) to service_role;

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
    -- 0061: no selfie or ID photos are required of a representative any more.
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
