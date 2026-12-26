# Arabic Terms and Privacy Policy, refund policy, two consent boxes (legal review, 2026-12-26)

Third of the owner's interim legal fixes. Source of the wording: the legal review Doc
("مراجعة قانونية لسياسة الخصوصية وشروط الاستخدام في Green Light", section "خطة الحل" and the
clause-by-clause sections).

**Pages.** `/terms/ar` and `/privacy/ar` are the Arabic documents, written out in full, section for
section with the English (`src/lib/legal-pages.test.ts`). `LegalPage` lays Arabic out right to left
and each page links to the other language. Terms §17: for users in Egypt, or consumers under
Egyptian law, the Arabic text governs.

**Terms, from the review:** §7 cancellation and refunds (14-day withdrawal, stop renewal any time),
§8 review before closure, §10 "Content Plan feature", §11 "to the extent the law allows", §13
liability and mutual indemnity, §15 Cairo Economic Court, §16 electronic contracting, §17 language,
new §18–23 (verification and compliance, companies' obligations, third-party platforms, our rights,
taxes and invoices, confidentiality); contact is now §24.

**Terms §6, from the deal contract (Claude Doc 7sy5kosRYvqYqoaqmvPjuY, clauses 4.2, 6.2, 7.1-7.3
and 15.3, same day):** the company pays Green Light a 7% platform service fee (4% its own, 3% the
creator's on the creator's behalf) before the deal starts, then pays the creator directly and
uploads proof; receipt is deemed after 3 business days; the refund rules of 15.3. Wording follows
the contract's English and Arabic text, adapted from "the parties" to the Terms.

**Terms, drafted here (owner to approve):** §7 "The price shown includes any applicable taxes" picks
one of the review's two bracketed options.

**Privacy, from the review:** §1 without "most protective"; §2 verification and support data; §3 PDPL
Art. 6 bases; §4 Groq wording; §9 Art. 26 / Law 206/2020 and the two retention lines; §10 California
shortened; §11 notice to users within 3 business days.

**Privacy, adapted:** §2 says creators and representatives take ID photos and a selfie, why
(needed for deals and the Verified badge), with a separate consent, and that the images are deleted
as soon as the review is decided (see the identity PR). "Deal payments" replaces "Wallet and
payouts": Green Light holds no deal money; the creator's payment details for a deal are seen only
by that deal's company; proofs and confirmations are kept with the deal (the review's text
described the wallet as running and claimed a PDPC licence). The sentence on "explicit written consent" for
sensitive data is left out: no such box exists yet. §8 (transfers) and the DPO line are not changed,
as the review says, until the PDPC application is filed.

**Data requests:** `DSR_RESPONSE_WORKING_DAYS = 6` (was 30 days).

**Consent:** two required boxes, Terms and Privacy (`accept_terms`, `accept_privacy`); both versions
are recorded per acceptance as before (0057), so no migration. Versions moved to 2026-12-26, so every
existing account is asked once on its next visit.

Not done: the review's two further boxes (sensitive data, transfer outside Egypt), a 30-day email
notice to existing users (Terms §14), and a lawyer's review of the Arabic text.
