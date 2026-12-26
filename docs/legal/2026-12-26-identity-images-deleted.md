# Identity check stays; ID and selfie images deleted right after the review (2026-12-26)

This replaces the earlier version of this PR, which removed the ID photos and the selfie.

Owner's decision in the legal channel: identity verification stays, because it is what
lets companies trust a creator, and it is tied to the Verified badge. The images must not
be kept: they are deleted as soon as the check is done, and only the result is kept.

## What changes

- **Still required, as today.** Creators (and company representatives) still take a photo
  of the front and back of their ID and a selfie in the verification wizard. The gate on the
  account is unchanged.
- **Separate, explicit consent before the camera.** A box on the identity step says what is
  collected, why (needed to take deals and for the Verified badge), who sees it (the review
  team only), where it is kept (private, encrypted storage) and when it is deleted. The
  camera stays closed until the box is ticked. Every identity image is sent with the consent,
  and the server refuses an image without it. The time of the consent is recorded on the case
  (`verification_cases.identity_consent_at`, migration 0061).
- **Deleted right after the decision.** When a reviewer approves or rejects a case, its ID
  and selfie images are marked deleted in the database and their files are removed from
  storage. Only the result stays: the case's status and review date. A file that could not
  be removed is retried by the existing daily retention job. "Request more info" deletes
  nothing, because the case is still open. Other documents (public profile photo, company
  papers, authorisation letters) keep the 365-day rule.

## Migration 0061 (not applied)

Adds `identity_consent_at`, lets the 0040 purge guard accept an identity image of a decided
case, and adds `verification_identity_purge_mark()`. It deletes nothing by itself. Tested
on a local Postgres with every migration applied.

## Waiting on the owner

- Apply migration 0061 before merging.
- The identity images of cases decided before this (on the live database on 2026-12-26:
  4 selfies, 4 ID fronts, 4 ID backs) are **not** touched. Deleting them now, keeping them
  until the 365 days, or another choice is his call.
- The Privacy Policy describes this in the Terms/Privacy PR.
- Lawyer review of the consent text.
