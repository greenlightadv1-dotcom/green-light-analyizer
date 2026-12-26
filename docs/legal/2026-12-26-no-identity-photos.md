# No selfie, ID photos or ID number at sign-up (legal review, 2026-12-26)

Second of the owner's interim legal fixes.

**Why.** The review found that creators' and representatives' selfies and ID photos (and the
ID number) were collected while the Privacy Policy said nothing about them, and identity
documents are sensitive data under Law 151/2020. A creator's platform connection (OAuth) already
proves the channel is theirs, which is what the product needs.

**What changed.**
- `src/lib/verification/rules.ts`: the identity camera step is gone for creators and
  representatives, and so is the ID number field. No selfie, ID front or ID back can be captured
  or uploaded any more (`allowed` no longer lists them).
- Companies still upload the commercial register, tax card and authorization letter; a
  representative still uploads the authorization letter.
- `supabase/migrations/0061_no_identity_photos.sql`: the database stops requiring the camera
  images at submission (creator in `verification_transition`, representative in
  `verification_submit_guard`). Everything else in both functions is unchanged. **Apply it before
  merging**, otherwise a creator's submission is refused with `verification:documents_missing`.
- Kept on purpose: legal name, date of birth (the Terms require 18+), nationality, WhatsApp number,
  platform connection, public profile photo.

**Not done.** Nothing stored is deleted. Images and ID-number hints saved before stay until the
365-day retention purge (0040) unless the owner decides to delete them sooner; the review
recommends deleting them now for decided cases. Payout details: no form asks for them now that the
wallet is paused (wallet PR), and none had been saved.
