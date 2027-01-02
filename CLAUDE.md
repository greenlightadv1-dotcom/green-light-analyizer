# Green Light — Project Spec for Claude Code

> "Your Personal Business Manager" — an admin-gated sponsorship marketplace
> connecting Creators and Companies. Read this file before writing any code.
> It is the single source of truth for brand, design system, data model,
> business logic, and tech stack. Ask before deviating from anything below.

---

## 1. What this product is

Green Light is a closed, admin-vetted marketplace (`Admin-Gated Sponsorship
Marketplace`) that connects content **Creators** with **Companies/Sponsors**
for paid sponsorship deals. The platform takes a **10% platform fee** on every
deal: 5% the company's and 5% the creator's, paid by the company to Green Light
once the deal is agreed; the company then pays the creator directly and Green
Light never holds deal money (§57, 2027-01-02; before that 7% = 4% + 3%, and
earlier a 10% commission through escrow).

### Core value propositions (design every feature around these)
1. **Kill screenshot fraud** — creators are verified via official platform
   APIs (YouTube Data API, Twitch Helix, and platform-specific Insights/
   Analytics APIs — see §7), never via self-reported screenshots. Stats
   shown anywhere in the product must trace back to an API sync or be
   clearly labeled as self-reported (see §7).
2. **Protect platform commission** — a Creator's real email/phone must never
   reach a Company. All contact happens through the platform so the
   commission cannot be bypassed.
3. **AI "Deal Co-Pilot"** — every inbound offer gets an instant price
   recommendation plus a risk rating: `green | yellow | red`, weighted by
   how verified the underlying audience data is (see §7.3).

---

## 2. Brand & Design System

### 2.1 Color palette (exact hex — do not approximate)

| Token | Hex | Usage |
|---|---|---|
| `navy` (Deep Obsidian) | `#293E61` | Primary brand color, headers, dark surfaces, primary buttons |
| `navy-dark` | `#1F2E47` | Deepest backgrounds, code blocks, cover/hero sections |
| `green` (Electric Neon Green) | `#62E823` | Accent, CTAs, success/positive states, highlights, the `G` wedge in the logo |
| `white` | `#FFFFFF` | Text on dark surfaces, light-mode backgrounds |
| `black` | `#231F20` | High-contrast text on light backgrounds |

> Note: an earlier draft of this spec referenced `#10B981` (teal-green) as
> the accent — that was a placeholder. **`#62E823` is the confirmed brand
> green**, sampled directly from the client's approved logo/palette artwork.
> Use `#62E823` consistently; do not mix in `#10B981`.

Suggested Tailwind config:
```js
// tailwind.config.js
theme: {
  extend: {
    colors: {
      navy: { DEFAULT: '#293E61', dark: '#1F2E47' },
      brand: { green: '#62E823' },
      ink: '#231F20',
    },
  },
}
```

### 2.2 Design language: "Liquid Glass"

An advanced glassmorphism style. Every panel/card follows this recipe:
```css
.glass-panel {
  background: rgba(41, 62, 97, 0.35); /* navy tint */
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 20px;
}
```
- Base app background: `#0A0D14` (deep obsidian, near-black) for the dark
  theme shell — glass panels float on top of this.
- **Liquid Glow Orbs**: large, soft, blurred radial-gradient blobs (green and
  navy) positioned absolutely behind the glass panels, animated with slow
  drift, to give the ambient depth typical of this style.
- **Motion**: use Framer Motion for all panel/route transitions — fade + slight
  scale/translate, nothing abrupt.

> **Update — 2026-11 visual identity (owner-requested redesign, branch only).**
> §2.1's navy/obsidian palette and §2.2's "Liquid Glass" recipe are
> superseded: warm off-white canvas `#F4F3EE`, white rounded cards (24px,
> hairline + soft shadow, no blur), near-black ink `#0E1210`, the brand lime
> `#62E823` (unchanged — the logo's own green) for primary actions, and deep
> forest `#0F3B2C` for secondary surfaces. Glow orbs and mesh gradients are
> removed. Lime is never text on a light surface; green text uses the
> `accent` token. Fonts: IBM Plex Sans Arabic alone for the whole site since 2026-12 (owner-supplied files in `src/app/fonts/`, loaded with `next/font/local`; Manrope is retired) (answers §13's
> typography question). The `navy`/`glass-panel` names survive as aliases.
> Full spec: `docs/DESIGN/GREEN_LIGHT_DESIGN_SYSTEM.md`.

### 2.3 Logo usage

Assets are in `/assets` next to this file:

| File | Use on | Description |
|---|---|---|
| `assets/logo_light_full.png` | Light/white backgrounds | Full horizontal lockup — navy "REEN" + green "LIGHT" wordmark with green/navy pie-chart "G" icon and tagline |
| `assets/logo_dark_full.png` | Navy / dark backgrounds | Same lockup, white "REEN" + green "LIGHT" wordmark, for the dark theme / hero / cover contexts |
| `assets/icon_color.png` | Favicons, avatars, small UI marks | Icon only (no wordmark), transparent background, navy + green — works on both light and dark surfaces |

Rules:
- Never recolor the wordmark outside navy/green/white.
- Minimum clear space around the logo ≈ the height of the icon's "G" mark.
- On the dark theme (the app's default), prefer `logo_dark_full.png` in the
  nav/header and `icon_color.png` as the favicon / collapsed sidebar mark.

> **Update — icon-only, real transparency.** The client later supplied two
> genuinely transparent icon files (confirmed via each WebP's VP8X alpha
> flag, not just visual inspection) and asked that the wordmark be dropped
> everywhere in favor of the icon alone, switching with the active theme:
> `public/branding/icon_dark.webp` (white mark, for dark surfaces) and
> `icon_light.webp` (navy mark, for light surfaces) — same "suffix names the
> surface, not the mark's own color" convention as the two `_full.png`
> files above. `src/components/brand/Logo.tsx` and `ThemedLogo.tsx` render
> these directly with no plate wrapper, since — unlike the three files
> above, which are still baked-opaque — these two actually have alpha. The
> `_full.png` lockups and `icon_color.png` are unused in the app now but
> left on disk; the favicon (`app/layout.tsx` metadata) still points at
> `icon_color.png`, not touched by this change.

### 2.4 Typography
- No custom typeface was supplied — use a clean geometric/grotesk sans
  (e.g. `Inter` or `Manrope`) for UI text.
- Headings: bold, navy on light surfaces / white on dark surfaces.
- The logo's own lettering is a custom blocky display face baked into the
  PNG — do not try to recreate it in a web font; always use the logo image
  for the wordmark itself.

---

## 3. User roles

```
creator | company | admin
```
- **admin**: the only role that can create accounts. No self-signup exists
  anywhere in this product.
- **creator**: receives sponsorship offers, connects platform accounts
  (YouTube/Twitch/Instagram), negotiates deals through the masked chat.
- **company**: browses/creates offers to creators, never sees a creator's
  real contact info.

---

## 4. Onboarding (Admin-Gated — build this first, it gates everything else)

1. Admin manually creates every account (creator or company). There is no
   public registration form.
2. System generates a temporary password and **forces a password reset on
   first login** — this must be a hard redirect/guard, not optional.
3. Plan upgrades, subscription changes, and payment confirmation are **not**
   handled in-app — they are handled manually via **Discord support
   tickets**. The app should surface a "manage via Discord" CTA rather than
   building its own billing UI for the MVP.
4. Payment rails referenced in support flows: Vodafone Cash / InstaPay /
   Meeza (MENA region), PayPal / Crypto (international).

> **Update — Plan & billing moved out of Settings, onto its own Pricing
> page.** `/pricing` (`src/app/(app)/pricing/`, sidebar-linked for every
> role) now owns everything this section describes: the §8 plan cards
> (MENA/Intl price, commission, features) each with a "manage via Discord"
> CTA, plus the promo/discount code redemption form (`redeemCode`,
> relocated from `settings/actions.ts` to `pricing/actions.ts`). `/settings`
> no longer carries any plan/billing UI at all — it's Account (display name,
> password — see below), the §5 email-forwarding alias, and WhatsApp
> notification settings. This is the same "manage via Discord, no in-app
> billing" policy from point 3 above, just surfaced where a creator or
> company would actually go looking for plans rather than folded into
> Settings.
>
> Settings' Account section also grew two capabilities this file didn't
> previously describe: a creator/company can change their own **display
> name** (`profiles.full_name`, already grantable to `authenticated` since
> migration 0003) and their **password** (`supabase.auth.updateUser`,
> the same call the forced first-login reset in `(auth)/set-password/`
> uses, just without that flow's `must_change_password` gate). The primary
> email stays plain read-only text — never an input, not even a disabled
> one — since it's the identity Supabase Auth and every RLS policy key off.

---

## 5. Email intake pipeline (sponsorship detection)

This is the core automation loop. Build it exactly as follows — do not
introduce Google OAuth, the Gmail API, or a CASA security review anywhere in
this flow; it's intentionally OAuth-free.

1. On signup, each creator is issued a unique inbound alias:
   `{handle}.{random}@analyze.greenlightadvs.com`
2. The creator sets up a **one-time Gmail auto-forwarding rule** from their
   real, unchanged public email to that alias (a manual, one-time Gmail
   setting — not something the app configures for them).
3. **Resend** receives the inbound email at that alias and fires a webhook
   to our backend.
4. Backend identifies the creator by the alias, then sends the offer text +
   the creator's full evaluation profile (see §7) to the **Gemini API** for
   evaluation (price recommendation + risk rating).
5. The email is auto-converted into a new **Deal Chat Room** inside the
   creator's in-app inbox.

> **Update — alias domain, suffix length, and rotation.** The inbound domain
> is `analyze.greenlightadvs.com`, matching the Resend receiving configuration;
> `NEXT_PUBLIC_INBOUND_DOMAIN` overrides it. `{random}` is four characters from
> a 32-glyph alphabet with no look-alikes (~1.05M per handle) — short enough to
> read aloud, and still unguessable, which matters because every delivery to an
> alias opens a deal room and spends a paid evaluation.
>
> Because an alias also lives in the creator's Gmail forwarding rule, changing
> one cannot be a single-column update. Migration 0020 adds
> `profiles.previous_inbound_alias`, and the §5.3 intake accepts either column,
> so a rule pointing at a retired alias keeps delivering until the creator
> re-points it. `scripts/rotate-inbound-aliases.mjs` performs the move and is
> idempotent.

> **Update — the inbound screener can now refuse a delivery (migration 0021).**
> Step 3 above gained a gate. `src/lib/ai/spam-filter.ts` no longer returns a
> boolean; it returns `accept | flag | reject` with a 0–100 score and the rules
> that fired, and the intake runs it *before* the evaluation, the WHOIS/Safe
> Browsing check and the WhatsApp alert — so a newsletter reaching a creator's
> alias now costs nothing instead of a paid evaluation each.
>
> `reject` is narrow on purpose, because the failure it can cause (a real offer
> that vanishes with nothing on the creator's screen) is far worse than the one
> it prevents. It needs all three of: a *machine-declared* bulk signal
> (`List-Unsubscribe`/`List-ID`, `Precedence: bulk`, `Auto-Submitted`, or a
> no-reply sender), no sponsorship wording anywhere in the message, and a score
> under the floor. Prose alone never rejects, and SPF/DKIM/DMARC failure never
> rejects either — plain forwarding breaks SPF by design and *every* delivery
> here arrives via a Gmail forwarding rule, so an auth failure describes the
> forwarding path rather than the sender. Scam-shaped offers are deliberately
> let through to be rated red rather than silently dropped.
>
> A refusal writes no deal room and no message. What it does write is the
> `inbound_emails` audit row, which 0021 extended with `subject`, `spam_score`
> and `spam_reasons` so a false positive is reviewable — the offer body is
> still never stored there, per 0008's own rule. `parse.ts` now also normalizes
> `headers` (object *or* array-of-pairs shapes) into a lowercased bag, which is
> what the machine-declared signals are read from.
>
> **Closed since — creators now see what was held.** The Deal Inbox opens with
> a collapsed one-line panel ("Emails held back by the filter in the last 30
> days: N") that expands to each held delivery's date, sender, masked subject
> and a plain-language reason (newsletter/bulk, no-reply sender, no readable
> content, not a sponsorship offer), plus a link to the Manual Analyzer —
> the on-platform way to turn a held offer into a room, since a held delivery
> has no stored body to restore. It renders nothing when nothing is held, and
> appears above the empty state too, because a creator with no rooms but held
> mail is exactly the one wondering where their offer went.
>
> This was deliberately **not** done with a creator RLS policy, and the reason
> is load-bearing: RLS gates rows, not columns, so a `creator_id = auth.uid()`
> policy would let any creator `select *` from the browser and read the raw,
> unmasked subject plus `detail`, `spam_score`, `spam_reasons` and the
> provider's message id. `inbound_emails` stays admin-only. The page reads it
> with the service role — scoped by the session's own profile id, which is
> therefore the entire access boundary and is never taken from input — and
> `src/lib/email/held.ts` projects a fixed set of fields, masks the subject
> with the §6.1 utility, and allowlists which rejections a creator sees at
> all (screener refusals, identified by their score rather than by prose, and
> empty deliveries; a suspended account's rejection, and any reason added
> later, stay admin-only by default). Bounded to 30 days and 20 rows.

> **Update — the body is fetched, not assumed (F1).** Resend's
> `email.received` webhook carries metadata only (no body, no headers), and
> the intake used to read `text`/`html` off it, so every inbound offer was
> evaluated on its subject alone. `src/lib/email/received.ts` now fetches the
> content from `GET /emails/receiving/:email_id` (two attempts, 4s each) once
> the alias resolves to an active creator, and `mergeReceivedEmail` folds it in
> before the screener and the evaluation. Idempotency is keyed on Resend's
> `email_id`, not the RFC `Message-ID` that every copy of an email shares — the
> same `provider_message_id` column, so no migration. A retryable fetch failure
> answers 5xx and the provider's redelivery reclaims the row (`claim.ts`); a
> permanent one is a 200 rejection. Text attachments are listed, not read: the
> API returns attachment metadata only.
>
> **Pre-merge review fixes.** *Parsing:* the body is capped before any regex
> runs (100k chars of text, 300k of HTML, `parse.ts`), a cut message carries a
> visible `TRUNCATION_NOTICE`, and `htmlToText` / `stripQuotedReply` are
> linear — they were quadratic on sender-controlled input (80k newlines took
> ~16s). *Stale claims:* a claim is `status='failed'` with `detail='processing
> since <ISO time>'`; a redelivery reclaims it by compare-and-swap on that exact
> string once it is older than `STALE_CLAIM_MS` (120s, twice `maxDuration`),
> and a live claim answers 503 instead of a 200 that ended Resend's retries.
> The room id is checkpointed onto the claim row before any message is
> written, so recovery appends to that room and skips a message it already
> stored. Residual: a kill between creating the room and checkpointing it
> falls back to the open-thread lookup, which misses a room already marked
> paid; closing that needs a transaction or a link column (a schema change).
> *Budget:* `lib/email/budget.ts` measures from the request's arrival — fetch
> ≤ 6s, model stops at 52s, 8s reserved for writes — and the model's 50s
> deadline can only be shortened by it. Database calls still have no
> client-side timeout. `scripts/claim-concurrency-pg.sh` checks the claim's
> SQL against a real local Postgres; the intake tests in
> `src/lib/email/intake-tests/` run the real `intake.ts` against in-memory fakes.

### 5.1 Manual Analyzer (fallback / quick path)
A lightweight alternate entry point with these fields:
`sender_email`, `message_text`, `sponsorship_type` (see §7.4),
`target_countries` (optional, company's intended audience — see §7.4)
→ instant AI price + risk recommendation. No email connection required.
Build this as a standalone form/modal, reusing the same AI evaluation
function as step 4 above.

> **Update — opening a room from the Analyzer is signed (D3), and Gmail's
> forwarding confirmation is not a deal (D4).** `analyzeOffer` signs its
> result (`src/lib/deals/analysis-quote.ts`: creator, sender, offer text, type,
> countries, risk, price; 30-minute expiry, its own key label so a Discover
> token never verifies here). `createDealFromAnalysis` is creator-only, stores
> the risk and recommended price only under a valid signature, validates the
> form server-side, and has its own `analyzer_create_deal` rate limit, the same
> fix Discover received.
>
> Step 2 of §5 produces one email the intake used to mishandle: Gmail's
> forwarding confirmation (`forwarding-noreply@google.com`, subject
> `(#code) …`) was accepted by the screener and opened a "sponsorship" room.
> `src/lib/email/gmail-confirmation.ts` now recognises it, and refuses it on a
> DKIM/DMARC failure, since it comes straight from Google, not via forwarding.
> The intake then creates no room, runs no evaluation, sends no WhatsApp
> alert, and **never visits the link**. The Deal Inbox's held panel shows the
> code (digits only) for the creator to type into Gmail. The setup guide no
> longer claims Green Light accepts it automatically.

---

## 6. Masked in-app chat

- A creator's real email/phone must **never** be rendered anywhere in a
  company's view of the product.
- Every outgoing chat message is passed through a regex filter that strips
  phone numbers, external links, and social handles (WhatsApp, Telegram,
  Discord) before it's stored/displayed.
- When a creator replies in-app, the reply is relayed to the company as an
  **official email sent from the platform's own server** — the company
  never sees the creator's real address, only the platform's sending
  address.
- **Violation policy**: any detected attempt to exchange direct contact
  info or move a deal off-platform → **permanent ban**. This should be
  logged (which regex matched, redacted) for admin review, in addition to
  being blocked in real time.

> **Update — reply in the same email conversation (2026-12-28, owner-requested).**
> A relayed reply now lands in the conversation the company started, in the
> company's inbox and in the creator's BCC copy. Intake keeps each delivery's
> RFC Message-ID and earlier ids (`inbound_emails.rfc_message_id` /
> `rfc_references`, migration 0068, written best-effort). The relay
> (`lib/email/relay-thread.ts`) answers with `Re: <the company's subject>` and
> `In-Reply-To` / `References` (`lib/email/threading.ts`). Without 0068, or for
> an older room, only the subject is matched; a room with no inbound email
> keeps `relaySubject()`. The sender reads `"<creator> via Green Light"`, still
> on the platform's own address: the owner wants replies to carry Green
> Light's identity, and the creator's real address is still never shown.

### 6.1 Masking utility (reference implementation — port faithfully)
```typescript
// mask.ts
export function maskSensitiveData(text: string): { maskedText: string; isMasked: boolean } {
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  const phoneRegex = /(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}|\b01[0125]\d{8}\b/g;
  const socialHandlesRegex = /(telegram|wa\.me|whatsapp|discord\.gg|t\.me)\/[a-zA-Z0-9_]+/gi;

  let isMasked = false;
  let maskedText = text;

  if (emailRegex.test(text) || phoneRegex.test(text) || socialHandlesRegex.test(text)) {
    isMasked = true;
    maskedText = text
      .replace(emailRegex, '[locked: email hidden by platform policy]')
      .replace(phoneRegex, '[locked: phone hidden by platform policy]')
      .replace(socialHandlesRegex, '[locked: external link hidden]');
  }

  return { maskedText, isMasked };
}
```
Notes for implementation:
- `phoneRegex` includes an Egyptian mobile pattern (`01[0125]XXXXXXXX`) —
  keep this even when generalizing, since MENA is a primary market.
- Run this **server-side** before persisting the message (not just
  client-side), so the raw contact info never touches the database or the
  company's client.

> **Update — the rules are ported faithfully; the `.replace()` chain is not.**
> On the client's instruction, links now win over phone numbers:
> `wa.me/201012345678` masks to `[locked: external link hidden]`, not to
> `wa.me/[locked: phone hidden by platform policy]`. That leftover `wa.me/`
> was the visible symptom, but simply moving the social rule to the front
> would have caused a regression. In `whatsapp/0101 234 5678` the link rule
> takes `whatsapp/0101`, and the `234 5678` left behind is too short to read
> as a phone number, so it would stay in clear. The underlying problem is
> the chain itself. Whichever rule runs first can cut a later rule's match
> short, so every order leaks something (the reference order already left
> the `/abc123` of `info@discord.gg/abc123` in clear).
>
> `src/lib/mask.ts` now runs all three regexes against the original text and
> tries each rule at every start position, not just leftmost, because a link
> can hide a second link (`t.me/discord.gg/abc123`). It then merges the
> overlapping matches and replaces each merged span once. When a span mixes
> rules, the label precedence is link, then email, then phone. The regexes,
> the labels, the Egyptian mobile pattern and `matched` (every rule that
> fired, for the violation log) are unchanged. `mask.test.ts` keeps the old
> chain, in all six orders, as a test oracle. A seeded property test asserts
> that the new version masks at least as much as every order and is
> idempotent. Half a million generated cases found no counterexample.
>
> The email regex has also gained one thing: a leading lookbehind,
> `(?<![a-zA-Z0-9._%+-])`, so a match can only start where a run of address
> characters starts. This changes performance, not what gets masked. A match
> that starts inside a run ends at the same `@` and the same domain as the
> match starting at the run's head, so it was always contained in that
> match. On a million generated inputs, the output, `isMasked` and `matched`
> were all identical to the version without it. Without the lookbehind, the
> engine retried a long run from every position: 20k address characters
> took about 0.5s (inputs are capped at 20k), and with it they take under a
> millisecond. `mask.test.ts` guards this with a deliberately loose timing
> bound.

### 6.2 Deal Chat Room fields
```
deal_status:      'new' | 'negotiating' | 'agreed' | 'paid' | 'disputed'
ai_evaluation:     'green' | 'yellow' | 'red'
offered_amount:    numeric
sponsorship_type:  'video_dedicated' | 'integration' | 'story_share' | 'live_mention' | 'post' | 'other'
target_countries:  text[]   -- countries the company wants to reach with this deal
```

> **Update — Deal Inbox: dual sources, company intelligence, AI reply
> drafts, WhatsApp alerts.** Migration 0017 extended the negotiation
> workspace without a schema rework for "where did this deal come from":
> the existing `deal_chats.company_id` already distinguishes an in-app deal
> (non-null, created via Discover) from an inbound/manual one (null) — the
> Deal Inbox filters and badges (`SourceBadge`) on that column rather than
> adding a new one.
>
> For the null (email/manual) case, `CompanyIntelligencePanel` shows the
> sender domain's WHOIS/trust data (`deal_chats.security_check`, populated
> by `runSecurityCheck` at deal-creation time — the same check already used
> elsewhere, just persisted now), a free-email-provider warning, and the
> creator's **own** deal history with that domain (`getOwnHistoryWithDomain`
> — deliberately scoped to the caller's own RLS-readable deals, not a
> cross-creator aggregation, since that would leak one creator's negotiation
> history to another via a shared sponsor domain). A heuristic (non-LLM)
> classifier tags `deal_chats.is_likely_sponsorship` on intake for a
> "possible spam" filter in the inbox list — best-effort, and never used to
> silently drop a delivery.
>
> The negotiation workspace also gained an **AI copyable response
> generator** (`generateReplyDraft`, on the NVIDIA model per §9) that drafts a
> reply from the latest offer, price and risk rating — a starting point the
> creator edits and sends themselves, not an auto-send.
>
> **Migration 0018 — `deal_chats.recommended_price_usd`.** The Co-Pilot's
> price recommendation used to exist only as prose inside a room's opening
> system message, which nothing could read back. That caused two real bugs:
> the Manual Analyzer had nowhere to put it and wrote it into
> `offered_amount` (the column meaning *what the sponsor offered*, so every
> analyzer deal showed the platform's own suggestion as the sponsor's), and
> the reply generator could not tell the model the recommended price, so its
> central instruction could never fire. It is now stored at creation time by
> all three paths, server-authoritative like `ai_evaluation`/`offered_amount`
> (never granted to `authenticated`), and shown in the deal sidebar beside
> the offer. Null on pre-0018 rows, which render without the row rather than
> showing a fabricated number. The analyzer now derives `offered_amount` from
> the pasted text with the same `extractOfferedAmount` helper the email path
> uses, so "Offer" means one thing everywhere.
>
> Separately, `profiles.whatsapp_number` / `whatsapp_notifications_enabled`
> (opt-in, set in Settings) drive an instant WhatsApp alert
> (`notifyNewDeal`, Meta's WhatsApp Business Cloud API) fired from every
> deal-creation path — email intake, Manual Analyzer, and Discover offers —
> on top of the in-app inbox. Quiet-degradation like every other optional
> integration here: missing config or a failed send never blocks deal
> creation.

> **Update — company profile, template fallback, and the one-click reply
> (migration 0021).** Three additions to the workspace above:
>
> *AI company brief.* `deal_chats.company_profile` caches
> `src/lib/ai/company-intel.ts` — a written background and trading history for
> the sender's domain plus a trustworthiness score, generated on demand (a paid
> call per deal; most inbound offers are read once and dropped, so spending it
> at intake would multiply exactly the cost the screener exists to avoid) and
> cached so reopening the room is free. It sits **below a rule** in
> `CompanyIntelligencePanel`, under an "AI-generated" tag, separate from the
> "Verified lookup" half above it. That separation is the point: `security_check`
> is *measured* (WHOIS, Safe Browsing, fixed rubric) and this is *generated*,
> and the two scores are never averaged — same rule §7.2 applies to declared vs.
> verified audience geography. The model is also required to answer
> `is_known_to_model: false` for a domain it does not recognise, and the UI
> renders that as "no public information" rather than printing prose, because a
> fluent paragraph about a company that does not exist is the failure mode that
> actually costs a creator money.
>
> *Reply templates.* `src/lib/deals/reply-template.ts` is a deterministic
> counter/accept/ask-for-budget generator built from the deal's own columns. It
> backs "Generate AI reply" whenever the model call cannot run — no
> `NVIDIA_API_KEY`, rate limit spent, endpoint down — which on a zero-cost MVP
> is most of the time, so the button always returns something usable. The draft
> is labelled `ai` or `template` so the creator knows which they are reading.
> The existing `CopyButton` covers the 1-click copy.
>
> *Direct reply.* `DirectReplyPanel` shows a ready-to-send reply, pre-filled
> server-side with the deal's structured context (deliverable, their offer, and
> a rate only once the negotiation stage states one — see the negotiation
> update below), editable, one click to send. It is **not** a `mailto:`, and
> that was a deliberate deviation from the request: a `mailto:` sends from the
> creator's own mail client, putting their real address permanently in the
> sponsor's inbox — which §6 forbids in as many words, §1's second value
> proposition depends on, §12 calls a security requirement rather than a UI
> convention, and the published Privacy Policy promises. It submits through the
> same `sendMessage` action the composer uses, so it inherits the identical
> §6.1 server-side mask, violation log and platform relay; a second send path
> with its own rules is how a masking guarantee grows a hole.

> **Update — staged negotiation co-pilot (2026-10-30).** For the room's
> creator, "Generate AI reply" and the Direct Reply body now come from
> `src/lib/deals/negotiation.ts` (pure) and `negotiation-context.ts` (server).
> The rate is computed from the creator's own media kit, with every factor
> labelled verified / synced / self-reported / sponsor-stated / estimated /
> missing. Synced and verified inputs are used only when under 30 days old;
> scope uplifts are labelled Green Light defaults, not market data. (The
> CPM was a placeholder too until 2026-12-20; see the market rate table note
> in §7.)
> The stage comes from the thread:
> - **discovery:** the first reply asks for scope, usage rights, exclusivity,
>   timeline and budget range, and names no price;
> - then proposal, counter, hold, accept_ready ("could work… before I
>   confirm"), and agreed.
>
> The creator's optional **private minimum** is validated, never stored,
> never logged, never sent to the model and never returned. Counters, quoted
> ranges and held rates never land at or below it. A model draft that states
> any figure outside the plan's allowed set, or the minimum, is replaced by the
> deterministic draft (`draftIsAcceptable`). Nothing is sent, accepted or
> agreed without the creator pressing Send. Company-side drafting is unchanged.

> **Update — Discover's rating is signed (company-flow audit).** A Discover
> offer is two steps, preview then send, and the send step used to store
> `ai_evaluation` and `recommended_price_usd` straight from hidden form
> fields. That let a company rate its own offer **green** at any "recommended"
> price, which is exactly what the column grant on those two fields exists to
> prevent. The preview now signs everything the rating depends on: company,
> creator, offer text, type, countries, risk, price and amount
> (`src/lib/deals/offer-quote.ts`). The signature is an HMAC keyed off the
> service-role key, so there is no new env var and no second AI call. The
> send step stores those values only under a valid signature less than 30
> minutes old. Sending also has its own rate limit (`offer_send`), because
> each send can ping a creator on WhatsApp, and every failure now shows an
> error instead of a silent no-op.

---

## 7. Audience & targeting data (drives the AI evaluation — not just avg_views)

`avg_views` alone is not enough to price a deal correctly. Two channels with
identical view counts can be worth very different amounts depending on
**where their audience actually is**, how engaged that audience is, and what
kind of sponsorship is being requested. The evaluation model must take all
of the following into account, and the schema/UI must clearly distinguish
**verified** data from **self-reported** data at all times — this is a direct
extension of the "no screenshots, no blind self-reporting" principle, not an
exception to it.

### 7.1 Fields to collect per creator/platform connection
- `avg_views`, `avg_ccv` (already in schema)
- `engagement_rate` — likes+comments ÷ views; flags "inflated" follower counts
- `content_category` — e.g. tech, gaming, beauty, finance (drives benchmark pricing)
- `content_language`
- **Audience geography** — see §7.2, this is the important addition
- `sponsorship_type` and the company's `target_countries` are captured on
  the **deal** itself (§6.2), not the creator profile, since they vary per
  offer.

### 7.2 Why "audience country" can't just be another self-reported field
Real per-viewer geographic breakdown is only available from a platform's
**Analytics/Insights API**, not its general public Data API — and most of
these Analytics APIs require the creator to grant OAuth consent. So instead
of pretending this data is free everywhere, the schema tracks two parallel
fields and the UI always labels which one it's showing:

- `declared_top_countries` — entered by the creator themselves. Always
  rendered in the UI with a visible "self-reported" tag.
- `verified_top_countries` — pulled from an official Analytics/Insights API
  the creator has explicitly connected via OAuth. Rendered with a "verified"
  badge and given full weight in the AI evaluation.

This keeps the platform's anti-fraud promise intact: nothing is presented
*as verified* unless it actually came from an API.

### 7.3 Per-platform verification matrix

| Platform | Audience-geo data source | OAuth scope sensitivity | Verified in MVP? |
|---|---|---|---|
| **YouTube** | YouTube **Analytics** API (`yt-analytics.readonly`) — viewer % by country | *Sensitive* scope — needs Google OAuth verification (review + demo video), but **not** a full CASA audit | Yes — opt-in, recommended for Pro/Elite |
| **Instagram** | Instagram **Graph API** insights (audience country breakdown) — requires a Business/Creator account linked to a Facebook Page | *Sensitive/Business* scope — needs Meta App Review | Yes — opt-in, same tier gating as YouTube |
| **Twitch** | No public endpoint exposes per-viewer country demographics to third-party apps | N/A | **No** — `declared_top_countries` only, clearly marked self-reported |
| **Kick** | No official public API for audience demographics | N/A | **No** — declared only |
| **TikTok** | Public Display API does not expose demographics for arbitrary accounts (Research API is restricted/academic access) | N/A | **No** — declared only (revisit if TikTok grants deeper access later) |

Key point on cost, carried over from the earlier discussion: adding
YouTube/Instagram Analytics OAuth does **not** trigger Google's CASA
security assessment (that only applies to *Restricted* scopes like Gmail).
It does require a lighter OAuth verification review (roughly days–weeks,
not months) and real engineering time for the OAuth flow, token storage,
and refresh handling. There is no direct platform fee for the API calls
themselves. Keep these connections **optional** and gated to paid tiers so
an MVP launch never blocks on Google/Meta review turnaround.

> **Update — no longer a paid feature (unified Creator Plan, 2026-10-31).**
> The table's "recommended for Pro/Elite" and "same tier gating" and the
> paragraph's "gated to paid tiers" are historical. There are no paid tiers:
> verified audience geography is available to **every creator**, decided by
> the platform's real integration state, never by a plan (§8's update,
> `INTEGRATION_STATUS` in `src/lib/media-kit/platforms.ts`). Today that means
> YouTube only. Instagram is *in development*: both the OAuth start route and
> the callback refuse it, so a state issued for YouTube cannot complete an
> Instagram connection. The connections stay optional, and companies are
> refused by role (`src/lib/access.ts`).

### 7.4 What the AI evaluation function should now receive
```
{
  avg_views, avg_ccv, engagement_rate,
  content_category, content_language,
  declared_top_countries,   // always present, always labeled self-reported
  verified_top_countries,   // present only if OAuth-connected; null otherwise
  audience_verified: boolean,
  sponsorship_type,         // from the deal
  target_countries,         // from the deal (what the company wants)
  offer_text
}
```
Weighting rule: if `audience_verified` is true, price using
`verified_top_countries` against `target_countries` with full confidence.
If false, still compute a recommendation from `declared_top_countries`, but
the risk rating (`green|yellow|red`) should be capped at `yellow` at best
when the deal's value is high and the only geo data is self-reported —
i.e., unverified audience data should never by itself produce a `green`
rating on a high-value deal.

> **Update — which value is "the deal's value" (owner decision, 2026-10-30).**
> The cap compares `rules.highValueBasisUsd(recommended, offered)`, the larger
> of the engine's recommended price and the sponsor's stated offer, against
> `HIGH_VALUE_DEAL_USD`. A missing or invalid offer is ignored, so the cap can
> only get stricter. Both the model path (`evaluate.ts`) and the rule-based path
> (`heuristic.ts`) apply it, and `EvaluationInput.offered_amount_usd` carries
> the offer only for this test. Still open: `HIGH_VALUE_DEAL_USD = 1000` is a
> placeholder this section never defines, and a deal with no geography at all
> is capped like self-reported. Separately (D6), missing creator analytics
> never by itself makes an offer red; it holds the rating at yellow.

> **Update — the creator's own price list (owner request, 2026-12-19).**
> Migration 0052 adds `media_kits.rate_card` (jsonb, USD per deliverable:
> `video_dedicated`, `integration`, `post`, `story_share`, `live_mention`;
> shape enforced by `private.valid_rate_card`). The creator sets it per
> platform on the Media Kit card, which shows the stats price beside each
> field. Discover shows companies a folded "Prices" table per platform: stats
> price, the creator's price, and the price that counts. The rule
> (`lib/deals/rate-card.ts`, `resolvePrice`): the creator's price counts
> unless the stats price is higher; with one of the two, that one. The stats
> price is the rule-based formula without the target-country factor (no offer,
> so no target countries), from the same market rate table. The rate card does not yet
> feed the offer evaluation or the Deal Room suggested rate. Saved in a
> separate update after the kit, so the media kit still saves before 0052 is
> applied; Discover shows no table until then.

> **Update — market rate table (2026-12-20, owner-requested).** The hand-written
> placeholder CPMs are gone. `src/lib/ai/market-rates.ts` holds a table built
> from published 2026 sources that were opened and checked (Kolect deal data,
> SponsorRadar, Streamforge, SponsorCraft, Mediacube, StarNgage), each value's
> source and arithmetic in the comments. A price is: average views / 1000 ×
> the niche's rate for one integration with a US audience × the deliverable's
> multiplier (integration = 1, dedicated 1.75) × the audience's region (US = 1,
> Gulf 0.5, Egypt and the rest of MENA 0.3; weighted by country share; Arabic
> with no countries 0.33; unknown 0.84) × the creator's size by average views
> (nano 2.69 … mega 0.8). All three engines use it: the rule-based evaluation
> (`heuristic.ts`, which keeps exporting CATEGORY_CPM / DEFAULT_CPM /
> TYPE_MULTIPLIER for old imports), the Deal Room rate (`negotiation.ts`) and
> the rate card's stats price (`rate-card.ts`). The model prompt
> (`price-model.ts`) now carries the same benchmark and is told to start from
> it. Engagement, target-country overlap and scope uplifts are still Green
> Light rules, not market data. Estimated rows (regions without measured deal
> data) are marked in the comments; refresh the table from the sources when
> they publish new figures, and later from Green Light's own closed deals.

> **Update — one fixed, fair price (2026-12-21, owner-requested).** Every
> price now comes from `statsPrice()` in `market-rates.ts`, and nothing else
> sets the number: the views price (above) on the platform's own numbers
> (`pricingReach`: the daily-synced figure first while fresh, the typed one
> otherwise), never below a follower floor (Kolect's 25th-percentile agreed
> fee by platform and follower tier, scaled by niche, region and deliverable).
> A YouTube "post" is a Short at 0.33 of a video (Streamforge); a TikTok view
> is 0.44 of the table (Kolect: $6.73 vs $15.46 per 1,000); engagement is
> compared with the platform's normal level (TikTok 7.83%, Instagram 2.83%,
> otherwise 4%), and unknown engagement counts as normal. `heuristic.fixedPrice`
> adds the target-country overlap (no adjustment when the sponsor named no
> countries) and the owner's rule that the creator's own rate-card price counts
> unless the stats price is higher. The model (`price-model.ts`) is given that
> fixed price and returns only the risk rating and the explanation; its JSON
> no longer has price fields. The Deal Room (`negotiation.ts`) and the rate
> card (`rate-card.ts`) use the same function and the same creator-price rule.

> **Update — platforms that are not connected yet (2026-12-21, owner-requested).**
> Until a platform is connected, it is priced on the same basis from what the
> creator types. Migration 0053 adds `media_kits.declared_follower_count`
> (self-reported, writable by the creator); `pricingReach` uses it only when
> there is no fresh synced count, so a connected account always wins. The
> Media Kit card shows the connected count read-only, otherwise a Followers
> field. A live mention on Twitch, Kick or YouTube is priced on `avg_ccv`:
> viewers × Streamforge's rate per viewer per hour (Twitch $0.915, YouTube
> Live $0.71, Kick uses Twitch's) × 2 hours × niche against gaming × region,
> never below the follower floor (`liveRateUsd`).

> **Update — a friendlier Creator Profile layer, on top of this section, not
> instead of it.** Migration 0017 added `profiles.bio` / `avatar_url` /
> `country` / `primary_language` / `base_rate_usd` / `social_links` /
> `shareable_slug`, and the Media Kit page now opens with a
> `CreatorProfileCard` (profile basics + social handles) and a
> `ShareableLinkCard` (`greenlight.com/p/<slug>`) above the existing
> per-platform panels. Nothing in this section changed: `avg_views`,
> `engagement_rate`, `declared_top_countries` / `verified_top_countries`,
> `audience_verified` and the whole OAuth verification flow still live on
> `media_kits` exactly as specified, still drive the AI evaluation exactly
> as specified, and are untouched by the new profile fields. The public
> `/p/[slug]` page (reachable signed-out — it's what a creator sends a
> sponsor) reads through a SECURITY DEFINER RPC,
> `creator_public_profile(slug)`, whose column list is hardcoded in its own
> migration SQL and explicitly excludes `primary_email` / `inbound_alias` /
> everything in this section — it shows the profile basics and connected
> platforms, never audience geography or verification status, self-reported
> or otherwise.

---

## 8. Pricing tiers

| Tier | MENA Price | Intl Price | Commission | Features |
|---|---|---|---|---|
| **Starter** (Free) | $0 | $0 | 15% | 5 email analyses/mo, 2 platform connections, basic chat |
| **Pro Creator** | $12–15 | $29 | 8–10% | Unlimited analysis, all platforms + Twitch/Kick live, fraud detector, verified audience geo (YouTube/Instagram OAuth) |
| **Elite / Agency** | $49 | $99 | 5% | Manage up to 5 accounts, Media Kit PDF export, VIP support, verified audience geo included |

Companies browse/access creators for free — commission is charged on the
deal, not on company seats.

> **Update — one unified Creator Plan (owner decision, 2026-10-31).** The
> table above is superseded and kept only as history. Starter, Pro and Elite
> are retired: every creator has the same access to the creator features,
> Company Access stays free, and the commission is a single **10%** on each
> completed deal, still settled manually (§12). No subscription price is
> listed, because none has been set; do not invent one. Several old claims were
> never built (a monthly analysis quota, "unlimited" analysis, Twitch/Kick
> live, a fraud-detector tier, multi-account management, PDF export), and
> they are gone from the copy rather than implemented.
>
> - **Source of truth.** `src/lib/plans.ts` holds the plan (commission and
>   implemented-feature keys). `INTEGRATION_STATUS` in
>   `src/lib/media-kit/platforms.ts` holds each platform's real state:
>   YouTube *available*, Instagram *in development* (no Connect; the OAuth
>   start route answers 403), Twitch/Kick *manual* (self-reported only),
>   TikTok/X *planned*. Pricing, the Media Kit and Settings all render from it.
> - **Authorization moved from plan to role.** Every company was stored as
>   Starter, so the old plan checks were what kept companies out of the Media
>   Kit and verified-geography OAuth. `src/lib/access.ts`
>   (`canUseCreatorFeatures`: creator or admin) now decides it on the server:
>   the Media Kit page (`requireCreatorFeatures`), every Media Kit server
>   action, and both OAuth routes. The connection ceiling is four platforms for
>   every creator (the schema's platform set), not unlimited.
> - **Stored data untouched.** `profiles.subscription_plan`, its CHECK
>   constraint, `subscription_expires_at` and `promo_codes` are unchanged, with
>   no migration. Nothing reads the plan to decide access. `requireProfile`
>   no longer rewrites an expired plan to Starter, the expiry banner is gone,
>   and promo codes are retired: generation and redemption both refuse on the
>   server, while past codes stay listed read-only in `/admin/promo-codes`.
> - **Abuse limits unchanged.** `ai_analyze_offer` is still 12/hour and
>   50/day. The Pricing page calls these fair-use limits, never "unlimited".
>   No monthly quota exists.
> - **Support.** Email (`SUPPORT_EMAIL`), a Discord ticket
>   (`DISCORD_INVITE_URL`) and WhatsApp (`WHATSAPP_URL`), every day
>   10:00–22:00 in the `Africa/Cairo` IANA zone (`src/lib/support.ts`; Egypt
>   observes DST, so never a fixed offset). This is not 24/7 and replies are
>   not instant.
>   Creators (and admins) also get a **Support & Help** page (`/support`,
>   nav item after Pricing): one card per channel, built from
>   `SUPPORT_CHANNELS` in the same file, behind `requireCreatorFeatures`.
>   Discord opens the server invite; there is no in-app ticketing.
> - This supersedes the §4 update's plan cards and promo-code form, and the
>   Terms §6/§7 were rewritten to match (`LEGAL_LAST_UPDATED` 31 October 2026).
> - **Effective date (owner decision, 2026-10-31).** The 10% rate takes effect
>   immediately on `COMMISSION_EFFECTIVE_DATE` (`src/lib/plans.ts`, 31 October
>   2026), with no 30-day notice. It covers every deal agreed on or after that
>   date, including the deals open but not agreed on it (six, all `new`, all on
>   the owner's test accounts; none were `agreed` or `paid`). A deal agreed, or
>   commission earned, before the date keeps its old rate. Terms §6 states the
>   date, and §14 names this as the one exception to its 30-day notice while
>   keeping that notice for every future material change and keeping its
>   no-retroactivity sentence. The date must equal the day this revision is
>   published; move it, and `LEGAL_LAST_UPDATED`, if publication slips. The
>   wording is for legal review before it is deployed. Nothing computes or
>   stores commission; settlement stays manual.

---

## 9. Tech stack (zero-cost MVP — build against these, don't substitute)

| Layer | Choice |
|---|---|
| Frontend / Hosting | Next.js + Vercel (Hobby free tier) |
| Backend / DB | Supabase free tier (Postgres + Realtime websockets + RLS) |
| AI engine | **NVIDIA NIM API** running `meta/llama-3.3-70b-instruct` (default; `NVIDIA_MODEL` overrides) — the only AI provider; see amendments below |
| Email | Resend free tier (3,000 emails/mo + inbound webhooks) |
| Platform stats (basic) | YouTube Data API v3, Twitch Helix API |
| Platform stats (verified audience geo, opt-in) | YouTube Analytics API (OAuth), Instagram Graph API insights (OAuth) |

> Note: this spec originally named **Google Gemini API** here, intentionally
> not Claude, for cost reasons on the high-volume analysis path. The client
> explicitly instructed a switch to **NVIDIA NIM** instead — an NVIDIA-provided
> key was supplied directly for this purpose. Reasoning behind the swap, and
> the §12 data-handling implications, are documented in
> `src/lib/ai/price-model.ts` and the README's Engine section. Build against
> NVIDIA going forward; do not reintroduce Gemini without asking first, per
> this file's own rule at the top.

> **Update — NVIDIA is the only provider (model: see *Model* below).**
> Two changes, both on the client's explicit instruction.
>
> *One provider.* A brief earlier revision ran every model call down a chain
> with a second vendor behind NVIDIA, so a rate limit on the primary failed
> over instead of dropping to arithmetic. That was removed in full — the
> vendor's endpoint, key, model, config, tests and documentation are all gone,
> and nothing in the codebase now reaches any AI host but NVIDIA. The path is
> exactly **NVIDIA → static fallback**: `src/lib/ai/chat.ts` makes the one
> call, `nvidia-config.ts` configures the one endpoint, and when it fails the
> callers fall to what they can compute themselves — `evaluate.ts`'s rule-based
> pricing and `lib/deals/reply-template.ts`'s written templates — or report the
> engine unavailable. **Do not reintroduce a second provider without asking**,
> per this file's own rule at the top.
>
> The consequence is worth stating plainly rather than discovering later: an
> NVIDIA 429, outage or wrong `NVIDIA_MODEL` now prices a real sponsorship deal
> with the rule-based engine, on a path the inbound webhook waits on
> synchronously. That is disclosed in the UI (`engine: "heuristic"` renders a
> "the AI engine could not be reached" line) and logged with the HTTP status,
> so it is visible rather than silent — but it is the accepted trade for a
> single-vendor setup.
>
> *Model.* The code default is `meta/llama-3.3-70b-instruct`
> (`NVIDIA_DEFAULT_MODEL` in `nvidia-config.ts`), picked on the client's
> instruction to use the fastest reliable text-only model. It replaced
> `z-ai/glm-5.3`, which had itself replaced `moonshotai/kimi-k3`. It is still
> overridable per deployment via `NVIDIA_MODEL` with no code change, and a
> value set there wins over the default. A wrong id
> is not an error: the call 404s and the product quietly serves rule-based
> output, so `/admin/system` and the server logs are where to check when AI
> output stops appearing. The key itself is only ever read from
> `NVIDIA_API_KEY` — it is never hardcoded, and rotating it is an environment
> change plus a redeploy, not a code change.
>
> **Update — the default model is retired (checked live, 2026-11-20).**
> NVIDIA answers `meta/llama-3.3-70b-instruct` with HTTP 410, "end of life on
> 2026-08-26", and the id is gone from the public catalog. A deployment without
> `NVIDIA_MODEL` has therefore served rule-based output only since that date.
> Choosing the replacement is the owner's decision, so the default is unchanged.
> 410 is now terminal and logged as `nvidia.model_unavailable`. A wrong key is
> diagnosed on 403 too, since NVIDIA answers an invalid Bearer key with 403
> rather than 401. `GET /v1/models` is public, so it never validates a key.
> No successful live model call has been made yet: no key was available.
> Evidence and steps are in `docs/G/NVIDIA_LIVE_CHECK.md`.
>
> **Update — `AI_ENDPOINT` (owner decision, 2026-11-22).** The free NVIDIA
> endpoint queued past the 32s attempt budget in production (Mistral Large 4,
> reasoning low), so every analysis fell back to rules. The owner approved
> pointing the one AI call at another OpenAI-compatible host. `AI_ENDPOINT`
> (optional, https, path ending `/chat/completions`) replaces the URL;
> `NVIDIA_API_KEY` / `NVIDIA_MODEL` then hold that host's key and model. Any
> other value is ignored and NVIDIA is used. It is still one provider at a time,
> with no failover chain. Planned: Groq, `openai/gpt-oss-120b`, Zero Data
> Retention on, since Groq does not train on API data (§12).

---

## 10. Database schema (Supabase / Postgres)

Apply as-is; extend with migrations rather than editing in place once
deployed.

```sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role TEXT CHECK (role IN ('creator', 'company', 'admin')) NOT NULL,
  region TEXT CHECK (region IN ('MENA', 'International')) DEFAULT 'MENA',
  subscription_plan TEXT CHECK (subscription_plan IN ('Starter', 'Pro', 'Elite')) DEFAULT 'Starter',
  inbound_alias TEXT UNIQUE,
  primary_email TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE public.media_kits (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  creator_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform TEXT CHECK (platform IN ('youtube', 'twitch', 'kick', 'instagram')) NOT NULL,
  avg_views INT DEFAULT 0,
  avg_ccv INT DEFAULT 0,
  engagement_rate NUMERIC(5,2),
  content_category TEXT,
  content_language TEXT,
  declared_top_countries JSONB,   -- e.g. [{"country":"EG","pct":40}, {"country":"SA","pct":25}]
  verified_top_countries JSONB,   -- same shape, only populated via OAuth sync
  audience_verified BOOLEAN DEFAULT FALSE,
  analytics_oauth_connected BOOLEAN DEFAULT FALSE,
  last_synced_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE public.deal_chats (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  creator_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_email TEXT NOT NULL,
  deal_status TEXT CHECK (deal_status IN ('new', 'negotiating', 'agreed', 'paid', 'disputed')) DEFAULT 'new',
  offered_amount NUMERIC(10, 2),
  ai_evaluation TEXT CHECK (ai_evaluation IN ('green', 'yellow', 'red')),
  sponsorship_type TEXT CHECK (sponsorship_type IN
    ('video_dedicated', 'integration', 'story_share', 'live_mention', 'post', 'other')),
  target_countries TEXT[],
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE public.messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  chat_id UUID REFERENCES public.deal_chats(id) ON DELETE CASCADE,
  sender_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  message_text TEXT NOT NULL,
  is_masked BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deal_chats ENABLE ROW LEVEL SECURITY;
-- TODO before launch: also enable + write RLS policies for media_kits and
-- messages (a creator/company should only read chats/messages they're a
-- party to; admin bypasses via a service role).
```

---

## 11. Roadmap (post-MVP)

- Video/script idea generation
- Copyright check
- Thumbnail idea generation
- Best posting time recommendations
- Expanding verified audience-geo coverage to TikTok/Twitch if/when those
  platforms open up suitable API access

> **Update — the dashboard teaser card is gone.** This section originally
> called for an "AI Assistant" card on the dashboard in a locked "Coming
> Soon" state (`ComingSoonCard.tsx`). A later dashboard redesign removed it
> outright, on the client's explicit instruction, to make room for the
> profile-completeness banner and a more prominent inbound-alias card (§14
> carries the rest of that round's changes). The roadmap items above are
> unchanged and still real future work — there is simply no in-app teaser for
> them anymore.

---

## 12. Terms & privacy constraints (design/implementation implications)

- Manual account activation only; forced password change on first login
  (see §4) — enforce server-side, not just a UI nudge.
- Off-platform contact exchange = permanent ban (see §6) — this is a hard
  business rule, not a soft warning after the first offense.
- Commission + payment confirmation flow through **internal escrow** — do
  not wire up a live payment processor for the MVP; model the escrow state
  in `deal_status` (`agreed → paid`) and reconcile manually via admin/Discord
  for now.
- A creator's email/phone must never be exposed to companies, full stop —
  treat this as a security requirement to test for, not just a UI
  convention.
- Chat must be encrypted at rest / in transit as applicable, with Supabase
  RLS enforced on every table that holds user or deal data.
- AI text processing is evaluation-only — do not log/forward offer text or
  chat content anywhere it could be used to train general-purpose models.
- Any OAuth-connected analytics data (§7) is used only to compute pricing/
  risk recommendations — never resold, never used to train general models,
  and revocable by the creator at any time (disconnecting must immediately
  set `audience_verified = false` and clear `verified_top_countries`).

> **Update — server logs go through one logger.** `src/lib/log.ts` is now
> the only way server code writes logs. There are no bare `console.*`
> calls left in `src/` apart from the client error boundary
> (`app/error.tsx`), which writes to the visitor's own browser console. Each
> event is one JSON line, `{"level","event",…fields}`, so Vercel's log
> search can filter on `event` (`nvidia.unavailable`, `relay.failed`,
> `resend_webhook.signature_rejected`, …). The logger also enforces the "do
> not log" rules above, rather than leaving them to each call site:
>
> - Every string runs through the §6.1 masker, except UUIDs, so they stay
>   traceable.
> - Error objects are reduced to name/message/code/status. Supabase's
>   `details` (which quotes row values) and fetch's `cause` never appear.
> - Strings are capped.
>
> Levels mean something:
> - **`error`**: an operation failed and someone should look.
> - **`warn`**: degraded but handled.
> - **`info`**: e.g. NVIDIA recovering on its second attempt.
>
> "Optional integration not configured" (NVIDIA, WhatsApp, Discord) is a
> `warnOnce` per server instance. Before this change it repeated on every
> deal. A failed NVIDIA call now produces exactly one `nvidia.unavailable`
> error naming why it stopped (`terminal_status`, `deadline`,
> `retry_after_exceeds_deadline`, `attempts_exhausted`), plus one
> `nvidia.attempt_failed` warning per attempt. There is still no error
> service such as Sentry. The JSON shape is what one would ingest from a
> Vercel log drain.

> **Update — the escrow state machine, and server-only deal writes
> (migration 0022).** `updateDealStatus` is now the only place a deal's status
> changes, and it enforces this bullet's `agreed → paid` rule. Parties
> (creator or company) move between `new`/`negotiating`/`agreed`/`disputed`.
> Only an admin marks a deal `paid`; admins see every deal in `/inbox`, and
> the status control offers them the extra option. A paid deal is the
> settlement record, so no party can move it again. Before this change, no
> one could set `paid` in the app, and either party could undo it.
>
> Migration 0022 revokes the `INSERT`/`UPDATE` grants (and their policies)
> that `authenticated` held on `deal_chats` and `messages`. The app never used
> them, because every write goes through the service role after the §6.1
> mask. But they let any signed-in user call PostgREST directly. Both of these
> were reproduced on the live schema in a rolled-back transaction:
> - a company stored `wa.me/2010… or call 0101…` unmasked, with no violation
>   logged;
> - a company opened a room in another creator's inbox as
>   `security@greenlightadvs.com`.
>
> **Status: applied to the live database on 2026-10-29** (migration history
> version `20261029204942`), after the owner confirmed it. Verified there: no
> INSERT/UPDATE grant left for `authenticated` on either table, only the two
> SELECT policies, realtime unchanged, row counts and checksums unchanged.

> **Update — YouTube API data retention (G1, migration 0023).** Per the
> YouTube API Services Developer Policies:
> - A token refresh Google answers with `invalid_grant` deletes that creator's
>   YouTube token and clears only the verified-geography columns on their
>   YouTube kit. A 5xx, timeout or `invalid_client` deletes nothing.
> - Verified geography counts as verified only while `verified_geo_synced_at`
>   is under 30 days old. That covers pricing, the Media Kit, the Dashboard and
>   the Analyzer. Discover's RPC has no timestamp and relies on the cleanup.
> - The daily `/api/cron/youtube-data-freshness` job clears verified geography
>   and the three sync-only public stats (`subscriber_count`,
>   `channel_view_count`, `media_count`, clocked by `youtube_stats_synced_at`)
>   at 29 days, and re-checks every stored token.
> - `engagement_rate` and everything a creator typed are never cleared.
>   `engagement_rate` has mixed provenance (form or sync) and no record of
>   which.
>
> The job only runs with `CRON_SECRET` set, which it is not in production yet
> (§16). Sensitive actions are rate-limited, and `rate-limit-coverage.test.ts`
> fails if one loses its limit: analyse, create deal, preview, send offer,
> send message, reply draft, company intel, promo redemption, niche
> detection, platform syncs.

---

> **Update — Google verification review (2026-11-28).** Google asked that all
> stored YouTube API data, backups and processors included, be deleted within 7
> days of a disconnect, account closure or deletion request and within 30 days
> of a revocation, and that none of it be kept (or anonymised) in closed-account
> deal records. Now: `purgeYouTubeData` (`src/lib/oauth/youtube.ts`) runs on an
> in-app YouTube disconnect and on `invalid_grant`, and clears verified
> geography, the synced stats, `engagement_rate` (mixed provenance, so cleared),
> the stored uploads and the YouTube snapshots, then deletes the token. An email
> deal room priced on verified YouTube geography stores `YOUTUBE_REASONING_NOTE`
> instead of the model's reasoning (`intake.ts`), since that text can quote the
> figures. Account deletion already cascades every YouTube table. The Privacy
> Policy §4/§5/§9/§10 says so (`PRIVACY_LAST_UPDATED` 28 November 2026) and
> states that Groq Zero Data Retention is on, which the owner switches on in
> the Groq console (Data Controls); merge only once it is.

## 13. Open questions to confirm before building further
- Exact escrow/payout mechanics once a deal reaches `paid` (currently
  manual via Discord — confirm if/when this should become automated).
- Whether `region` (`MENA` / `International`) is user-selected at admin
  creation time or auto-detected, since it drives pricing display.
- Final typography choice (Inter vs. Manrope vs. other) — no brand font was
  supplied, so this is a free choice unless the client specifies one.
- Whether verified audience-geo (YouTube/Instagram OAuth, §7) ships in v1
  or is fast-followed shortly after MVP launch, given the extra OAuth
  review lead time.

---

## 14. Public landing page & theming

`/` is now a real public marketing page (`src/components/landing/`), reachable
without a session — previously the root just redirected straight to
`/dashboard` or `/login`. This does **not** add self-signup: the "Request
access" CTA and every other contact point route to Discord/WhatsApp, per §4's
admin-gated model, which is unchanged.

- **Contact channels** — `src/lib/constants/contact.ts` is the one place
  Discord/WhatsApp URLs are defined. Reused by the landing page, `/settings`'
  Plan & billing card, and `/suspended`.
- **Palette** — still exactly §2.1's hexes (`#293E61` / `#1F2E47` / `#62E823`).
  A later design pass proposed a different navy/green pair; it was rejected in
  favor of the confirmed brand colors already implemented everywhere else.
- **Light/dark mode is app-wide.** `ThemeProvider`
  (`src/components/ThemeProvider.tsx`, wrapping `next-themes`) is mounted at
  the root, defaults to system preference, and is switchable via `ThemeMenu`
  (`src/components/ui/ThemeMenu.tsx` — Light/Dark/System, in the dashboard
  `TopBar` and the landing nav). This reverses this section's original
  "landing-page-only" scoping decision, made before the client asked for a
  fully themeable dashboard.
  - Almost every `text-white`/`border-white`/`bg-white`/`divide-white`
    utility across the app (Sidebar, TopBar, every dashboard/admin view) was
    a foreground tint, not literal brand white, so those were converted to
    the theme-reactive `--color-fg` token (§2.1's `@theme` block) rather
    than adding a `dark:` pair to every one — flip that one CSS variable
    under `:root.dark` and the whole app re-themes. `glass-panel` /
    `glass-panel-solid` and the body mesh gradient (§2.2) each carry their
    own light/dark recipe the same way.
  - The exception: a few surfaces are deliberately a fixed dark "code
    block" regardless of theme (§2.1's navy-dark usage) — generated
    codes/passwords, the violation log excerpt, and the deal room's
    "via Green Light" system bubble. Those keep literal `text-white`, since
    ink-on-navy in light mode would be close to unreadable.
  - Literal, always-white surfaces (the Logo's own asset, landing's white
    cards) still use the real `white` token and are untouched by this.
- **Desktop layout** — the authenticated app shell's outer container
  (`(app)/layout.tsx`, mirrored in `preview/layout.tsx`) is `max-w-[1680px]`
  with responsive gap/padding (`lg:`/`2xl:` steps), not the earlier
  `max-w-7xl` (1280px) — that read as a narrow centered column on large
  desktop monitors.
- **Logo** (`src/components/brand/Logo.tsx`) — superseded by the icon-only,
  genuinely-transparent asset switch documented in §2.3's own update note;
  see there rather than here.

---

## 15. Internationalization (i18n) & RTL

A Language switcher (`src/components/ui/LanguageMenu.tsx`, Globe icon,
same glassmorphism dropdown as `ThemeMenu`) sits next to the theme toggle in
`TopBar` and the landing nav. Five languages: English, Arabic (`ar`),
French, Spanish, German — `src/lib/i18n/locales.ts` is the list, each with
its own native-script name and `dir`.

- **Mechanism, deliberately not next-intl.** `src/components/LocaleProvider.tsx`
  is a custom, non-routing i18n provider — no `/ar/dashboard`-style locale
  prefixes. `proxy.ts`/`session.ts` already carry a fair amount of custom
  auth-guard routing logic; layering a routing-based i18n library's own
  middleware on top risked real conflicts there for a feature that doesn't
  need locale-specific URLs. The provider mirrors `ThemeProvider`'s shape
  instead: a module-level external store (via `useSyncExternalStore`, not
  `useState`+`useEffect` — reading `localStorage` inside an effect and
  pushing it into state is exactly the "sync with an external system" case
  that hook exists for, and the lint rule that later caught this same
  pattern in `ThemeToggle` flagged it here too) persisted to `localStorage`,
  with the same inline no-flash `<script>` technique next-themes uses for
  its own class script — it sets `dir`/`lang` on `<html>` before the tree
  paints, so a returning Arabic visitor doesn't see the page flash
  LTR-then-flip-RTL.
- **`t("nav.dashboard")`-style dictionaries** — `src/lib/i18n/dictionaries/
  {en,ar,fr,es,de}.ts`. English is the structural source of truth; the other
  four are typed against it (`Dictionary`), so a missing/extra key across
  any of them is a type error, not a silent runtime fallback.
- **Translation scope, deliberately partial.** The shared chrome (Sidebar
  nav labels, TopBar, the theme/language menus' own labels), the public
  landing page, and — as of a later pass — the inner content of Dashboard,
  Manual Analyzer, Deal Inbox, Media Kit and Settings (form fields, card
  titles, table headings, badges, empty/error states) all run through the
  `t()` dictionaries via seven namespaces (`common`, `badges`, `dashboard`,
  `analyzer`, `inbox`, `mediaKit`, `settings`) on top of the original
  `nav`/`topbar`/`theme`/`language`/`landing`. Still English, disclosed
  rather than silently missed:
  - **Admin pages** (`/admin/*`) — not part of this pass.
  - **Data-driven strings that live in `lib/` files, not JSX** — the
    per-platform verification notes in `lib/media-kit/platforms.ts`
    (`VERIFICATION_SUPPORT[...].note`, e.g. "Twitch exposes no per-viewer
    country data…") and the `sponsorship_type` values stored in and read
    back from the database (`chat.sponsorship_type?.replace(/_/g, " ")`).
    Translating those means making a data module locale-aware, a real
    follow-up this file doesn't claim is done.
  - **User- and AI-generated content** — chat message text, the Manual
    Analyzer's canned `reasoning` string, and anything else that is data
    rather than UI chrome is never translated; per §12, offer/chat text is
    evaluation-only and isn't rerouted through translation either.
  - The `<option>` elements under the Analyzer's sponsorship-type `<select>`
    carry an explicit `bg-slate-900 text-white dark:bg-slate-900
    dark:text-white` class: native option popups don't reliably inherit the
    app's `--color-fg` theme token in dark mode, so they're pinned dark and
    readable regardless of theme rather than left to inherit.
- **RTL layout**: the shared chrome's physical Tailwind utilities
  (`border-l-*`, `pl-*`/`pr-*`, `right-0`/`left-0`, `text-left`) were
  converted to logical ones (`border-s-*`, `ps-*`/`pe-*`, `end-0`/`start-0`,
  `text-start`) so they flip automatically under `dir="rtl"` — flex-row
  layouts (Sidebar+content, TopBar's icon row) mirror on their own, that's
  plain CSS under `dir`, not something built here. The one manual case is
  `hover:translate-x-0.5` (a CSS transform, which doesn't flow with `dir`
  the way logical properties do) — paired with an explicit
  `rtl:hover:-translate-x-0.5`. Decorative-only elements (the landing
  hero's ambient glow blobs) were left physically positioned; they're not
  reading content, so an unmirrored accent isn't a correctness bug.

---

## 16. Feature freeze & launch readiness (from 2026-10-22)

**Feature freeze.** No new features or ad-hoc improvements until launch. A
change goes in only if it fixes a launch blocker: something that leaks a
creator's contact details, lets a party bypass the platform or the commission,
loses or corrupts deal data, breaks a core flow (§4 onboarding, §5 intake,
§6 chat, Discover → deal room → paid), or makes the legal pages untrue.
Everything else goes on the post-launch list. Ask before treating anything
else as a blocker.

> **Approved exception (2026-10-31).** The owner approved one limited
> exception to the freeze: the unified Creator Plan and its 10% commission,
> accurate pricing and legal copy, the role-based authorization that change
> requires, the support channels and published hours, and their tests and
> docs (see §8's update). It does not cover unrelated feature work.
>
> **Approved exception (2026-11-23): Media Kit de-clutter.** The owner asked
> for the crowded `/media-kit` page to be simplified before launch. Unadded
> platform forms start closed (one "Add" button each), the shareable-link card
> shows only once a link exists, categories and documents sit in a collapsed
> section, and the "Coming soon" card, TikTok's repeated geography note and the
> non-YouTube "Content performance" placeholder are gone. The audience field now
> accepts Arabic-Indic digits, `٪` and `،`. No schema, action or labelling
> change; verified/self-reported tags are untouched.
>
> **Approved exception (2026-11-24): self-opened accounts (owner decision).**
> Get Started now opens the account itself: name, email, the applicant's own
> password (`passwordProblems`) and the journey's basics. `submitAccessRequest`
> creates the auth user server-side (`auth.admin.createUser`, email confirmed,
> public sign-up stays OFF), a profile with `account_status:
> "pending_verification"` and the journey's verification case, signs the
> person in and sends them to `/verification` — no emailed link anywhere.
> The account is confined to `/verification` until a reviewer approves the
> case, which activates it (`verification_transition`); approval also carries
> the creator's public photo, handle and categories onto the profile. Details
> are locked once submitted and shown read-only (`LockedDetails`). Reviewers
> get a "Tell them on WhatsApp" link (wa.me, no API) for approved accounts.
> Terms §2 and Privacy §12 were rewritten (`TERMS_LAST_UPDATED`,
> `PRIVACY_LAST_UPDATED` 24 November 2026; wording for legal review). Admin-
> created accounts stay active at once. The older application → activation
> link path (`/apply`, tokens) still works for applications opened before.
> `Permissions-Policy` allows `camera=(self)` site-wide, because Next.js
> navigates client-side and a per-page header blocked capture.

**Definition of Done ("Launch Ready")** — all of these must be true:
1. `main` carries every fix, CI-equivalent checks pass (`npm test`, `tsc`,
   `lint`, `build`), and the production deployment of that commit is READY.
2. Every migration in `supabase/migrations/` is applied to the live project
   (0022, outstanding when this section was written, was applied on
   2026-10-29; 0023 on 2026-10-30, see the update below).
3. The production smoke test passes end to end, with real test accounts:
   - admin creates a creator and a company, and the forced reset works;
   - mail to a creator's alias opens a deal room;
   - the company previews and sends a Discover offer;
   - both sides chat, with masking verified;
   - the deal goes agreed, then admin marks it paid.
4. The production environment has every required variable (`.env.example`),
   and `/admin/system` shows no unconfigured *required* integration.
   `NEXT_PUBLIC_ENABLE_UI_PREVIEW` must be unset in production.
5. Supabase Auth's Site URL and redirect URLs are set to the production
   domain, and the password rules are tightened: at least 10 characters,
   with digits, upper/lower-case letters and symbols. Leaked-password
   protection (HaveIBeenPwned) is Pro-plan only. Free-plan projects also
   pause after about 7 days of low activity, and while paused every inbound
   offer fails. So the owner decides between Pro ($25/mo, which removes
   both problems) and Free with those two risks accepted. §9's zero-cost
   rule is the owner's to bend, not ours.
6. The legal pages name the operator. `ENTITY_REGISTERED_NAME`,
   `ENTITY_ADDRESS` and `ENTITY_REGISTRATION` in
   `src/lib/constants/legal.ts` are filled with the owner's real details, and
   never invented.
7. ~~The owner has decided whether in-app (Discover) deals keep showing the
   company's real email to the creator.~~ **Decided 2026-11-24: hidden.**
   Migration 0043 makes `deal_chats.sender_email` the company's display name
   on every room with a `company_id` (a trigger, so Discover, accepted
   invitations and any future path all get it; existing rooms scrubbed).
   Display names on `profiles` can no longer carry an email, a phone number
   (7+ digits, Arabic-Indic included) or a link, in the app
   (`lib/name-contact.ts`) and in the database (same trigger migration),
   because the other side of a deal sees them.

> **Update — production smoke test passed (2026-11-24).** Run on
> `www.greenlightadvs.com` with the Smoke Test accounts (the owner signed in;
> every check was confirmed in the live database):
> - mail to the creator's alias opened a deal room, priced by the real model
>   (this run found the model rating a no-data creator green; D6 now applies
>   to the model path too);
> - the creator's reply with a phone number, a `wa.me` link and an email was
>   masked before storage, logged in `violation_logs` (no automatic ban) and
>   relayed by email (`relay_status = sent`);
> - the company completed its details, previewed and sent a Discover offer;
>   the room shows the company's name, not its email (0043), and the offer's
>   email and phone were masked;
> - creator moved the deal to `agreed`; neither party is offered `paid`; the
>   admin marked it `paid`.
> Also verified: every required Vercel variable is set, including
> `CRON_SECRET`, `NVIDIA_MODEL`/`AI_ENDPOINT` and `ROLE_MAILBOX_FORWARD_TO`.
> Still open for item 5–6: Supabase Pro vs Free, the `ENTITY_*` details;
> and malware scanning (§21).

> **Update — release deployed: production at `aefe9db` (2026-11-22).** The
> Supabase project had been paused by the Free plan's inactivity rule; it was
> restored first. Migrations 0025–0041 were then applied to the live project as
> one transaction (migration history name `release_0025_0041`), comments
> stripped, after the same combined file passed the local harness (84/84). The
> owner accepted applying without a backup (no real user data yet). Every
> function, policy and trigger the release defines was fingerprinted
> (`md5(pg_get_functiondef)`, policy and trigger definitions) and matches the
> local reference exactly; row counts are unchanged and 0036's backfill left the
> one old failed relay as `failed_permanent`. `main` was fast-forwarded from
> `5580a78` to `aefe9db`, which also moves `LEGAL_LAST_UPDATED` and
> `COMMISSION_EFFECTIVE_DATE` to 22 November 2026, the publication day (§8's
> rule). Vercel production is READY; `/terms` shows the new date and
> `/get-started` opens. Still open: `verification_reviewers` is empty, Supabase
> Auth sign-up is not yet confirmed off, `NVIDIA_MODEL`/`CRON_SECRET`/
> `ROLE_MAILBOX_FORWARD_TO` are unverified in Vercel, the `ENTITY_*` details,
> malware scanning, and the signed-in smoke test.
>
> **Update — production at `5580a78` (2026-10-31).** `main` was fast-forwarded
> from `24db05b` to `5580a78`. Vercel production deployment
> `dpl_mBdwmQuq6HS8n32i7aRMYPWMKTfy` is READY on `www.greenlightadvs.com` and
> `greenlightadvs.com`. Its only code change over `24db05b` is the
> `platform_sync` rate limit; the rest is documentation. No migration, data or
> environment change went with it. The previous production deployment,
> `dpl_4yETVdehG6tWLNyybpBSfu2idZuw` (`24db05b`), stays available for rollback.
>
> Read-only smoke tests passed after the deploy:
> - `/` returns 200, and `greenlightadvs.com` lands on `www`;
> - `/privacy` and `/terms` return 200 with the YouTube/Google disclosures;
> - `/api/cron/youtube-data-freshness` returns 401 JSON, not a login
>   redirect;
> - a signed-out `/dashboard` redirects to `/login?next=%2Fdashboard`.
>
> Not verified:
> - **Runtime logs.** They stayed inaccessible: the Vercel API answers 403 to
>   both runtime-log calls, even with the team id.
> - **CI run 136 on `main`** (`5580a78`) was still pending when the
>   deployment was verified. It completed with `success` afterwards.
> - Nothing signed-in was exercised.
>
> **Earlier — production at `24db05b`, migration 0023 applied, cron not yet
> active (2026-10-30).** `main` was fast-forwarded to `24db05b` and Vercel
> production deployment `dpl_4yETVdehG6tWLNyybpBSfu2idZuw` was READY on
> `www.greenlightadvs.com`. Migration `0023_verified_geo_synced_at` was applied
> to the live project **before** that deploy (migration history version
> `20261030171145`). It only adds two nullable timestamp columns to
> `media_kits` (`verified_geo_synced_at`, `youtube_stats_synced_at`); no data
> changed, and every migration in `supabase/migrations/` (0001–0023) is now
> applied.
>
> **`CRON_SECRET` is not set in Vercel Production** (still true at `5580a78`).
> `vercel.json` registers
> the daily `/api/cron/youtube-data-freshness` job (03:17 UTC), but without
> the secret the route answers 401 to every call. That was checked on
> production after the deploy. So the YouTube freshness cleanup is
> **not actually running**: nothing is deleted, and no stored token is
> re-checked with Google. `/admin/system` reports `CRON_SECRET` as a missing
> *required* variable because `GOOGLE_OAUTH_CLIENT_ID` is set, which keeps
> item 4 above open. Until the owner sets it (16+ characters, then a
> redeploy), the privacy policy's 30-day deletion statement describes code
> that is deployed but not scheduled. Once it is set, the job's first runs
> will refresh the one stored YouTube token through Google every day. No
> secret value is recorded in this repository.

**Not launch-gating** (fast-follow): verified audience geo via YouTube /
Instagram OAuth (§7.3). Google and Meta review times are outside our control.
Declared-only geo is already fully labelled, and §7.4 already caps the
risk rating when the data is unverified. Also post-launch: error-tracking
service, company-side new-message notifications, and the §11 roadmap.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## 18. Growth history, design system and release docs (branch only, 2026-11-02)

Not deployed. Status, evidence and blockers live in `docs/RELEASE/`:
- `MASTER_IMPLEMENTATION_AUDIT.md`
- `MISSING_FEATURES_MATRIX.md`
- `IMPLEMENTATION_REPORT.md`
- `DATABASE_MIGRATION_PLAN.md`
- `PRODUCTION_RELEASE_CHECKLIST.md`
- `PENDING_OWNER_DECISIONS.md`
- `ROLLBACK_PLAN.md`

- **Migration 0025 `media_kit_snapshots`** (not applied anywhere):
  - **Writes:** one row per media kit per UTC day, written only by the server after a successful YouTube stats sync.
  - **Reads:** owner or admin only.
  - **Growth:** shown only from two real snapshots on different days (`lib/media-kit/growth.ts`).
  - **Retention:** snapshots are deleted at 29 days, on each sync and by the daily freshness job. YouTube API policy III.E.4 forbids keeping Non-Authorized Data longer than 30 days, so longer history is an owner decision.
- **Design system:** `src/components/ui/` and `src/lib/ui/`, with semantic tokens in `globals.css` and `DESIGN.md`.
  - Consequential actions use `ConfirmDialog` / `ConfirmActionForm`, and success is shown only after the server confirms.
  - Server-action errors are dictionary keys, translated on the client.
- **Media Kit PDF v1:** the browser's print dialog, from the public profile. No PDF service.
- **Local migration test:** `bash scripts/local-migrations-test.sh` applies 0001–0025 to a throwaway Postgres and runs `supabase/tests` and `supabase/verify`.
- **Still pending the owner:** the legal dates and operator details, `CRON_SECRET`, and the durable admin audit design (not written; it takes the next free migration number, 0033 or later, since 0026–0032 are used in §19).

## 19. Collaboration lifecycle (branch only, 2026-11-02)

Not deployed. **Migration 0026 is not applied anywhere.**

- **Tables:** `briefs`, `invitations`, `collaborations`, `deliverables` and the append-only `collaboration_events`.
- **Access:**
  - `authenticated` has SELECT only, under RLS: parties and admins; creators also see published briefs.
  - Every write goes through a `collab_*` SECURITY DEFINER function, executable by `service_role` only. It locks the row and refuses with `collab:<code>`, which `lib/collab/rules.ts` maps to a dictionary key.
- **Server actions** (`src/app/(app)/collaborations/actions.ts`) take the actor from the session, never from the form. They also validate input, mask free text with the §6.1 masker (logging violations) and apply the `collab_write` rate limit.
- **Flow:**
  - A company publishes a brief and invites creators. Publishing needs complete company details.
  - The creator accepts, declines or requests changes. Accepting opens a deal room (`deal_chats`, `negotiating`).
  - Both sides confirm the same terms; the terms are then frozen and the room goes `agreed`. `paid` stays admin-only (§12).
  - Deliverables are submitted (https link or note), approved or sent back for revision. The company completes once every deliverable is approved.
- **Commission:** no money moves and no commission is computed. The UI states that the 10% commission is settled manually.
- **Owner decisions still open (PENDING_OWNER_DECISIONS item 9):** representatives have no access to a company's briefs or collaborations, and there are no reviews.
- **Pages:**
  - `/briefs` (company);
  - `/opportunities` (creator);
  - `/collaborations` (both sides; admins read-only);
  - previews under `/preview/…`.
- **Tests:**
  - `supabase/tests/collaboration_lifecycle_test.sql`;
  - `src/lib/collab/*.test.ts`;
  - `scripts/collab-ui-e2e.mjs`.

**Notifications (migration 0027, not applied).**
- **Creation:** a trigger on `collaboration_events` writes one `notifications` row per party except the actor, unless that person muted the category in `notification_preferences`.
- **Contents:** ids and the event kind only; wording is rendered at read time.
- **Reads:** recipients only, under RLS.
- **Writes:** the server marks rows read (`read_at` is the only column `service_role` may update) and saves preferences, always scoped to the session's id. Nobody but the trigger inserts.
- **UI:** the bell in `TopBar` (creators and companies) and `/notifications`.
- **Delivery:** in-app only; no email or push.

**Shortlists, portfolio and public-profile sections (migration 0028, not applied).**
- **Shortlists:** company-private (owner-only RLS; creators and admins cannot read them). Saved from Discover's selected-creator panel and managed at `/shortlists`.
- **Portfolio:** `/portfolio`, creator-owned.
  - Items are private by default.
  - A brand is named publicly only with `brand_name_public`, the creator's recorded consent. The wording is pending the owner (PENDING_OWNER_DECISIONS item 10).
  - Portfolio text goes through the §6.1 mask.
- **Section visibility:** `public_profile_settings` toggles what `/p/<slug>` shows.
  - `creator_public_profile()` keeps 0017's columns and returns NULL for a hidden section.
  - `creator_public_portfolio()` returns public items only, when the section is on.
  - With no settings row, the public page is unchanged and the portfolio is off.
- **Writes:** service role, scoped to the session's id, rate-limited (`shortlist_write`, `portfolio_write`).

**Content planning (migration 0029, not applied).**
- `/content` (creators): private ideas and drafts (script, hook, title, description) with a status board and a month calendar.
- `content_items` is owner-only under RLS, with no admin read. Writes go through the server, scoped to the session's id and rate-limited (`content_write`).
- A trigger refuses a collaboration the creator is not party to, a scheduled item without a date, and more than 500 items.

**G across collaborations and content (no migration).**
- **Context:** G's context (`collabContext`, caller's own client, RLS) adds briefs, invitations, collaborations with a computed next step (`lib/g/collab.ts`), and the creator's content plan.
- **Proposals:** G may prepare at most 2 per reply:
  - `content_draft` (creator);
  - `invitation` (company: own published brief, directory creator, not yet invited);
  - `message_draft` (either party, own collaboration).
- **Server filtering:** `allowedProposals` scopes the ids and masks the text, and a proposal with an ungrounded figure is dropped.
- **Execution:** the UI (`components/g/GProposals.tsx`) shows each proposal as an editable form behind `ConfirmActionForm`. Confirming calls the ordinary server action (`saveContentItem` / `inviteCreator`), and a message draft is only copied. G itself never executes anything.

**Email forwarding fixes (diagnosed in `docs/EMAIL_FORWARDING_DIAGNOSTIC.md`).**
- **Role mailboxes:** mail to the root-domain role mailboxes (`support@`, `privacy@`, `security@`, `legal@`, `deals@`) used to be rejected by the intake and reach nobody.
  - `src/lib/email/role-mailbox.ts` now forwards it to `ROLE_MAILBOX_FORWARD_TO`, an operator inbox that is not yet set in production. No room is created.
  - Without that variable, the mail is recorded and logged as `inbound.role_mailbox_unrouted`.
- **New messages:** migration 0030 (not applied) notifies the other party of a new message in an in-app room. Email rooms keep the email relay.
- **Relay outcome:** the relay's outcome write is now checked (`relay.outcome_not_recorded`).

**Analyzer fixes (`docs/AI_ANALYZER_ROOT_CAUSE_REPORT.md`).**
- **Hidden like counts:** they no longer count as zero likes in engagement.
- **Synced reach:** the YouTube sync keeps the median views of the recent uploads (migration 0031, not applied). These columns are server-only and cleared at 29 days with the other synced stats. The assessment shows them as synced; pricing does not use them yet (owner decision 12).
- **API failures:** YouTube API failures during a sync are logged.

**Verification and self-registration (migration 0032, not applied; `docs/CREATOR_KYC_SPEC.md`, `COMPANY_KYB_SPEC.md`, `COMPANY_REPRESENTATIVES_PERMISSIONS.md`).**
- **Account status:** `profiles.account_status` defaults to `active`. A `pending_verification` or `rejected` account is confined to `/verification`: `requireProfile` redirects it there, and `loadApiSession` answers 403.
- **Cases:** cases (`creator_kyc`, `company_kyb`, `representative`) move through `verification_transition()`. That function is service-role only; it locks the row, checks the actor and state, writes the history, and activates or links on approval.
- **Documents:** they live in the private `verification-docs` bucket. Uploads go only to the caller's own editable case, and the type is decided by magic bytes. Admins view documents through 5-minute signed URLs, and each view is logged.
- **Admin review:** at `/admin/verification`. Approval is a **manual document review**: no face or liveness provider is integrated, and the UI never says "identity verified".
- **Self-registration:** `/register` is off unless `SELF_SIGNUP_ENABLED=1`, which is an owner decision (it changes §3/§4 and Terms §2). New and existing emails get the same answer, and accounts start `pending_verification`.

## 20. Follow-up gap closure (branch only, 2026-11-03)

Not deployed. **Migrations 0032 (rewritten) and 0033–0037 are not applied anywhere.**
Details: `docs/ACCOUNT_ACTIVATION_FLOW.md`, `docs/IDENTITY_DOCUMENT_SECURITY.md`, `docs/IMPLEMENTATION_TEST_REPORT.md`, `docs/PRODUCTION_READINESS_REPORT.md`.

- **Account creation (supersedes §19's self-registration):**
  - The sequence is now Get Started → application (`access_requests` + a `verification_cases` row, `profile_id` NULL) → reviewer approval → a one-time activation link → the account is created.
  - `/register` and `/auth/confirm` are removed, and nothing calls `signUp`.
  - Tokens: 32 random bytes; only their SHA-256 is stored (`application_tokens`). A resume link lasts 14 days and lives in an httpOnly cookie. An activation link lasts 48 hours, is single-use, and is claim → checkpoint → complete, so a crash is recoverable.
  - Supabase Auth's public sign-up must be **off** (owner configuration).
- **Reviewers:** only admins listed in `verification_reviewers` can see or decide cases. The table is empty by default.
- **Camera-only identity capture:** a creator needs a selfie, ID front and ID back, captured through `CameraCapture` (getUserMedia → canvas JPEG). There is no file input or gallery, and no fallback. The server rejects non-JPEG and EXIF-bearing images, and the database requires `capture_method = 'camera'`.
  - This is **not** liveness or face matching.
  - The Permissions-Policy header now allows the camera only on the capture pages, and the microphone same-origin for G (it was blocked before).
- **Retention:** `VERIFICATION_RETENTION_DAYS` (unset means never purged). The purge route is not scheduled.
- **Taxonomy (0033):** `taxonomy_terms` is the source of truth, managed at `/admin/taxonomy`.
  - It is seeded with the existing ids, plus genres as parents of the games.
  - Triggers check every id written to profiles and briefs. Deactivating a term never breaks stored data, and a term in use cannot be deleted.
- **Representative scopes (0034):** a link grants nothing until the company grants a scope at `/team`.
  - Grantable: `company.view`, `company.edit`, `discovery.view`, `briefs.view`.
  - Financial or contractual scopes are refused pending an owner decision.
  - Enforced in RLS, in `creator_directory()` and on the server.
- **Analytics (0035):** the 50 most recent YouTube uploads are stored for 29 days, giving top content and cadence. A window the sample does not cover reads "not enough data". Engagement and median reach still use the newest 10.
- **Relay lifecycle (0036):** queued → processing → sent / retryable / permanent, with backoff, a Resend idempotency key per message, and `/admin/relays`.
- **Official news (0037):** YouTube Official Blog RSS and the Steam news API (developer posts only). Headlines and links only.
  - Refresh is manual at `/admin/news`; the cron is off and unscheduled. *Superseded by §51: the refresh is scheduled daily and adds GDELT.*
  - Headlines appear on the Content plan and in G's DATA.
- **G:** replies in the language the message is written in, labels recommendations, and gives each metric's source and last update.
- **Social audit:** `docs/SOCIAL_INTEGRATIONS_AND_SYNC_AUDIT.md`.
  - Instagram's pinned Graph v19.0 expired on 2026-05-21, so Instagram stays disabled.
  - Kick now has an official API, which makes §7.3's "no official API" outdated.

## 21. Registration, onboarding and trust verification (branch only, 2026-11-19)

Not deployed. **Migration 0039 is applied to the isolated stack only.** Full description: `docs/REGISTRATION_ONBOARDING_FLOW.md`. It extends §19/§20 and builds no second system.

- **Email verification is recorded and enforced.**
  - Opening the emailed link sets `access_requests.email_verified_at` and writes an `email_verified` event.
  - The trigger `verification_submit_guard` refuses submission without it (`verification:email_unverified`).
  - No account exists before approval; Terms §2 is unchanged.
- **Phone** is a WhatsApp contact number: validated, stored normalised, never verified (no OTP or SMS).
- **Multi-step wizard** (`STEPS` in `lib/verification/rules.ts`, `CaseEditor`):
  - a progress bar and one step at a time;
  - each step saves only its own fields (`mergeDetails`);
  - a review step that gates submission;
  - a status panel for the other states, with the reviewer's reason shown on a rejection;
  - a rejected applicant can get a read-only link.
- **Creator:** main platform, handle, links and categories, plus a public `profile_photo` (an upload, image-only, ≤ 2 MB, separate from the camera identity images). At activation, `carry-over.ts` copies the photo, handle and categories to the profile.
- **Representative:** now also needs camera selfie and ID images. A typed company name grants nothing (explicit reviewer approval, then company-granted scopes, §20).
- **Company KYB:** adds business activity and the authorized representative's name, title and WhatsApp number.
- **Admin:**
  - trust checks: email verified, phone unverified;
  - duplicate signals: same phone, name and date of birth, registration or tax number, or email;
  - a "still missing" list;
  - note labels say which notes the applicant sees;
  - admin-created accounts are `active` at once with no verification case
    (owner decision, 2026-11-24, replacing "start `pending_verification`").
    Verification details are collected only on `/get-started` → `/apply`.
- **No promised review time.** The "24 hours" copy was removed.
- **Owner decisions:** PENDING_OWNER_DECISIONS §14.

**Follow-up, same day (migration 0040, isolated stack only; owner decisions):**
- **Notes:** internal reviewer notes live in `verification_notes`. Reviewers only, through RLS; the case's subject never; append-only; no history event and no email. Applicant-facing notes stay on the case (`info_request`, `decision_reason`).
- **Enhanced review:**
  - `verification_flags` covers suspected fraud, identity forgery and impersonation;
  - a flag decides nothing;
  - approving a flagged case, or a later case from the same email, needs an internal justification note written after the flag (enforced in the database).
- **Reapplication:** a rejected applicant starts a new application. A rejected account reapplies through `verification_reapply()`: it becomes pending, never active, until a reviewer approves the new case.
- **Photo metadata:** public avatars, including the activation copy, are stripped of EXIF, GPS, XMP, IPTC, comments and text chunks, losslessly, by `lib/image-metadata.ts`. A rotated JPEG keeps only its orientation tag. Private documents are untouched.
- **Retention is 365 days:**
  - enforced by the database (`retention:not_due`);
  - purged daily by `/api/cron/verification-retention` (scheduled in `vercel.json`, needs `CRON_SECRET`);
  - each purge is audited without contents, and failures are recorded and retried;
  - `VERIFICATION_RETENTION_DAYS` is gone.
- **Details:** `docs/REGISTRATION_ONBOARDING_FLOW.md` (update section) and PENDING_OWNER_DECISIONS §15.

**Second follow-up (migration 0041, isolated stack only; owner decisions):**
- **Second reviewer:** approving a case with an applicable fraud flag needs a reviewer who raised none of those flags, through `verification_transition()` only, with their own internal justification written after the flag.
  - "Applicable" means the same case, the same email, or a strong identity fingerprint.
  - The rule is enforced by the guard trigger and checked early in the server action.
  - Each such approval is audited in `verification_flag_approvals` (reviewers only).
- **Duplicate fingerprints:** `verification_match_keys` (service role only) holds keyed HMAC fingerprints.
  - Strong: ID number, name and date of birth, registration or tax number with the country. Weak: phone, which only warns.
  - The ID number is a required field stored only as a fingerprint plus a `••••xx` hint.
  - Matches are warnings for reviewers, never decisions.
- **Malware scanning is NOT implemented.** It is a launch blocker: `docs/RELEASE/MALWARE_SCANNING_REQUIREMENT.md`.
- **Details:** `docs/REGISTRATION_ONBOARDING_FLOW.md` and PENDING_OWNER_DECISIONS §16.

## 22. G Phase 1: real AI and core intelligence (branch only, 2026-11-20)

Not deployed, and no migration. Status and evidence: `docs/G/G_PHASE1_STATUS.md`. **All validation used the fake model or the AI down.** No real model call has succeeded: the default model is retired (§9's update) and no key was supplied.

- **Page-entity context** (`lib/g/entity.ts`, `entity-server.ts`):
  - the deal room, collaboration or brief on the current page;
  - read with the caller's own client **and** an explicit party check, because RLS lets admins read every deal and G summarises nobody else's;
  - the caller's unread notifications.
  - Prompt fences can no longer be closed by untrusted text.
- **Deal Room intelligence** (`lib/g/dealroom.ts`, `DealRoomCard`):
  - recorded facts (status, offer, proposed or frozen terms, deliverables, next step) kept separate from rule-based interpretations (unanswered questions, chat amounts that differ from the record);
  - a masked, bounded thread;
  - copy-only follow-up drafts, now also for email deal rooms.
- **Creator brief recommendations** (`matchOpportunities`):
  - skip expired briefs and briefs whose invitation was accepted, declined or withdrawn;
  - report unknown criteria, the budget against the creator's own base rate, and the invitation status.
  - No application feature is described: companies invite.
- **Applicants and accounts awaiting verification** (`/api/g/applicant`, `GApplicantHelp` on `/apply` and `/verification`):
  - identity from the resume cookie or the session only;
  - a fixed projection of the caller's own cases: status, missing keys, the reviewer's applicant-facing text, the next step;
  - never notes, flags, match keys or documents;
  - no review time; text only; rate limit `g_applicant`.
- **Safety and UX:**
  - `g-action-safety.mjs` covers a stale proposal, a cross-company replay and copy-only drafts;
  - suggestions follow the page;
  - `a11y-g-phase1.mjs` found 0 axe violations;
  - voice is unchanged and tested with a fake recognizer only.

## 23. Platform account connections (2026-11-23, owner-approved)

The owner approved building every platform connection (an exception to §16's
freeze). **Migration 0042** (`platform_account_connections`) extends the
platform checks and adds `media_kits.stats_synced_at`.

- **Twitch, Kick, TikTok** (`src/lib/connect/`, `/api/connect/[platform]/start|callback`):
  the creator signs in on the platform, which proves ownership; the account's
  public counts then come from the official API, labelled as synced.
  - Twitch: no scope at all; follower total, plus the median views of the last
    20 past broadcasts.
  - Kick: OAuth 2.1 with PKCE (the verifier is derived from the signed state,
    nothing stored); the public API has no follower count, so Kick proves the
    channel and keeps its name in sync only.
  - TikTok: `user.info.basic/profile/stats` and `video.list`; followers,
    video count, median views of the last 20 videos. Needs TikTok app review.
  - None of them gives audience geography: that stays self-reported (§7.2).
  - One platform account can back only one Green Light account (checked at the
    callback, fail closed). The OAuth state is now bound to its flow
    (`connect:<platform>`), so a state for one platform cannot finish another.
  - Disconnect deletes the token and clears the synced counts.
- **TikTok is now a storable platform** (`Platform`, `PLATFORMS`, five-platform
  ceiling).
- **Instagram:** Graph API moved from the expired v19.0 to **v26.0**, audience
  geography reads `follower_demographics` (the retired `audience_country` is
  gone), the scope gained `pages_read_engagement`, and the short-lived Meta
  token is now exchanged for a long-lived one with its real expiry. Still
  needs Meta App Review.
- **Switching on:** a connection is offered only when the platform is listed
  in `NEXT_PUBLIC_LIVE_CONNECTIONS` (instagram, twitch, kick, tiktok) **and**
  its app credentials are set (`TWITCH_CLIENT_ID/SECRET`, `KICK_CLIENT_ID/SECRET`,
  `TIKTOK_CLIENT_KEY/SECRET`, `META_APP_ID/SECRET`). Redirect URL to register:
  `<app URL>/api/connect/<platform>/callback` (Instagram keeps
  `/api/oauth/instagram/callback`).
- **YouTube:** Google data-access verification is not done yet (100-user
  lifetime cap, unverified-app screen). Submission pack:
  `docs/RELEASE/GOOGLE_OAUTH_VERIFICATION.md`.
- **Privacy Policy** gained §6a and names Groq as the AI processor; it now has
  its own date (`PRIVACY_LAST_UPDATED`), separate from the Terms'.
- **Not verified live:** no Twitch, Kick, TikTok or Meta app exists yet, so no
  real call has been made. Shapes follow the official docs read on 2026-11-23.

## 24. Unread lights and self-service account deletion (2026-11-28, owner-requested)

Migration **0044** (`unread_email_rooms_and_account_closure`).

- **Unread state.** Email rooms now notify their creator: any message the
  creator did not write (the opening summary, a relayed sponsor reply) leaves
  the one unread `message_received` row per room that 0030 keeps for in-app
  rooms. Opening a room marks it read (`markChatRead`, service role, scoped to
  the session's id), and so does a message arriving while it is open
  (`markRoomRead`).
- **Notification lights.** `/api/nav-badges` returns per-link counts
  (`navBadgesFromUnread`: messages → Inbox; invitations → Opportunities for a
  creator, Briefs for a company; terms/deliverables/status → Collaborations).
  Admins get pending work instead: open applications, cases awaiting a
  decision (reviewers only) and unreviewed violations. `useNavBadges` shares
  one fetch per navigation across the Sidebar, the mobile drawer and the tab
  bar; `NotificationDot` is the pulsing green light, and the Inbox list shows
  it on each unread room.
- **Delete account** (Settings, creators and companies; admins refused). The
  person retypes their password and a confirmation word (`DELETE` or `حذف`);
  rate limit `account_close`. `close_account()` refuses an account with an
  agreed or disputed deal, then in one transaction deletes every platform
  token and media kit (YouTube API data included), the portfolio, content
  plan, shortlists, settings, notifications and team links, anonymises the
  profile ("Deleted account", undeliverable address, no alias/slug/WhatsApp)
  and bans it with reason `account_closed`. The server then deletes the
  person's own files (`avatars`, `creator-documents`) and moves the auth user
  to the undeliverable address, banned. Deal rooms, messages, violations and
  verification cases stay under Privacy §9; none holds YouTube API data.
  Privacy §10 describes the button.

## 25. YouTube: connect once, no handle (2026-12-01, owner-requested)

Owner reported (screenshots) that a connected YouTube account still demanded a
manually-typed channel handle and showed red English errors ("Add your channel
handle above before syncing / …before detecting your niche"), and that the
platform felt managed in two places.

- **Sync off the connection, not a handle.** `youtubeChannelRef` resolves a
  kit's channel from `oauth_connections.external_account_id` (the id the OAuth
  flow already stored); `fetchYoutubeChannelStats`/`fetchYoutubeRecentVideos`
  now take a `ChannelRef` (`{channelId}` when connected, `{handle}` for the
  manual path). `syncYoutubeStats` and `detectNiche` only need a typed handle
  when there is no connection.
- **Connect once → data pulled.** The OAuth callback, after marking connected,
  runs `autoSyncYoutubeOnConnect` + `autoSyncYoutubeGeoOnConnect`
  (`src/lib/media-kit/youtube-sync.ts`, best-effort via `Promise.allSettled`;
  never blocks the redirect), so stats + verified geography are there when the
  creator lands on the Media Kit. The stats write is shared with the manual
  sync via `persistYoutubeStats` (snapshot guards updated for the move).
- **No handle nag when connected.** The "requires a channel handle" hint becomes
  `notSyncedConnected`; a connected OAuth platform hides the manual handle field
  (`handleManagedByConnection`). The two hardcoded English errors are now the
  translated `actionErrors.youtubeConnectOrHandle`.
- **One connect home — the Media Kit (owner follow-up, 2026-12-01).** The §7.3
  connect/sync/disconnect lifecycle now lives *in* each platform's Media Kit
  card, not in Settings. `VerificationPanel` (rendered per platform in
  `MediaKitView`) is no longer a read-only "manage in Settings" link: it holds
  the Connect link (`/api/oauth/<platform>/start`), the Sync-now form
  (`syncVerifiedGeo`) and the Disconnect form (`disconnectAnalytics`), the same
  controls the old `SocialConnections` card held. `MediaKitView` takes
  `oauthConfigured` (from the page via `oauthConfigured()`), so a platform whose
  app is not registered on this environment shows "pending review" instead of a
  dead Connect button. `SocialConnections` is deleted and `/settings` no longer
  loads or renders connections — Settings is now Account + email intake +
  WhatsApp only. So nothing about a platform is managed in two places.
- **A link is accepted in place of a handle (owner request).** The manual
  handle field (shown only when a platform is *not* OAuth-connected) now accepts
  a pasted profile URL as readily as a bare `@handle`
  (`src/lib/media-kit/handle.ts`, `parsePlatformHandle`, applied in
  `saveMediaKit`). A `youtube.com/channel/UC…` link is stored as the channel id
  itself, and `youtubeChannelRef` routes a stored `UC…` value through the
  `{channelId}` sync path with no lookup. `youtube.com/@name`, `/c/`, `/user/`,
  `tiktok.com/@name`, and `twitch`/`kick`/`instagram` links all reduce to the
  handle; a plain typed handle is unchanged. Parsing is covered by
  `handle.test.ts`.

## 26. Web Push notifications (2026-12-01, owner-requested)

The owner chose Web Push as the one notification channel (WhatsApp API is paid,
a native app on iOS can't ship outside the App Store, and email is the clutter
the product exists to escape). Migration **0045** (`push_subscriptions`).

- **No dependency.** `web-push` can't be added here (locked installs), so
  `src/lib/push/webpush.ts` implements VAPID (RFC 8292) + aes128gcm payload
  encryption (RFC 8291/8188) on Node's built-in `crypto`. `webpush.test.ts`
  round-trips a real encrypt→decrypt against a generated UA keypair and
  verifies the VAPID JWT signature.
- **Engine.** `send.ts` posts one encrypted message and degrades quietly like
  every optional integration (unconfigured → no-op, never throws); a 404/410
  marks a dead subscription. `notify.ts` fans out to every device of a profile,
  resolves the recipient's language from `profiles.primary_language`, prunes
  dead subs, and exposes `pushNewDeal` / `pushNewMessage` / `pushDealStatus` /
  `pushDailySuggestion`. Copy is baked per message (`copy.ts`), Arabic-first.
- **Three events, wired at the same sites as the WhatsApp alert.** New deal
  (Discover, Analyzer, email intake), deal tracking (`sendMessage` → the other
  in-app party; `updateDealStatus` → every party but the actor, so an admin
  marking paid notifies both), and a daily AI content idea
  (`/api/cron/daily-content-suggestions`, 09:07 UTC, `CRON_SECRET`-gated, one
  idea per *subscribed* creator from their niche via the live engine with a
  deterministic fallback — `src/lib/ai/content-idea.ts`).
- **Subscribe/unsubscribe** (`/api/push/subscribe|unsubscribe`): service-role
  writes scoped to the session's own id (0045 grants `authenticated` only
  SELECT/DELETE on its own rows, no INSERT — same boundary as 0022/0044).
- **Install + enable UI.** `public/manifest.webmanifest` + `public/sw.js`
  (both excluded from the session proxy), and `EnableNotifications`
  (`src/components/push/EnableNotifications.tsx`) on the Dashboard and
  Onboarding: a one-tap enable on Android/desktop, and the add-to-home-screen
  steps on iOS (where Web Push only works once installed, iOS 16.4+). It renders
  nothing when the browser can't do push or `NEXT_PUBLIC_VAPID_PUBLIC_KEY` is
  unset. Copy is in all five languages (`push` namespace).
- **New env (required for delivery):** `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`,
  `VAPID_SUBJECT`, and the client-exposed `NEXT_PUBLIC_VAPID_PUBLIC_KEY`.
  Without them the UI hides and sends are a no-op — the product is unaffected.

## 27. YouTube average views is derived, and pushes survive serverless (2026-12-02)

- **avg_views for YouTube is never typed once connected.** `persistYoutubeStats`
  writes the median of the recent uploads into `avg_views` (only when the API
  returned a sample). The Media Kit card shows it read-only with a note, and
  `saveMediaKit` leaves the column alone when the form omits it. Without a
  connection the field stays manual. `assessment.ts` labels it `synced` while
  it equals the synced median and the stats are fresh.
- **Retention.** It is YouTube API data now: `purgeYouTubeData` clears it, and
  the daily freshness job clears it only for kits whose stats timestamp is
  older than 29 days (never for a kit that never synced, whose value is the
  creator's own).
- **Daily refresh.** The same cron re-fetches stats for every connected,
  still-authorised creator whose last sync is over 2 days old
  (`refreshYoutubeStatsForCreator`), so views, engagement and growth snapshots
  stay current without anyone pressing Sync.
- **Push delivery.** `notify.ts` defers every send with `after()` (falls back to
  running now outside a request); a bare `void promise` could be frozen before
  the push left. The intake now also pushes when a sponsor writes again into an
  open room (a counter-offer), which previously alerted nobody.
- **Connector refresh.** The same daily job also refreshes connected Twitch,
  Kick and TikTok accounts whose counts are over 2 days old
  (`lib/connect/refresh.ts`, sharing the cron because Hobby caps cron count).
  A connection whose token cannot refresh is skipped, never deleted.
- **Known gaps (not changed):** Instagram counts still update only by hand
  (disabled pending Meta review); TikTok's median views is not copied into
  `avg_views`.

## 28. Gmail confirmation is link-only now (2026-12-02)

Gmail's forwarding confirmation no longer carries a `(#code)` subject, only a
`mail-settings.google.com/mail/vf-…` link, so D4's detector missed it and it
became a junk deal room with no way to finish setup. `isGmailForwardingConfirmation`
now also accepts an exact Google sender whose body has that link (DKIM/DMARC
failure still rejects). The intake stores only the link's **path** and the
requesting address in `inbound_emails.detail` (`gmail forwarding confirmation|<path>|<email>`,
no migration); `held.ts` re-validates it and rebuilds the URL with the host fixed
in code, only for a Google-sent row. The held panel shows an "Approve in Gmail"
button (a plain link the creator opens; the server never visits it) and who is
asking. This relaxes §5's earlier "digits only" rule, on the owner's approval.


## 29. The daily content idea is grounded in the creator's channel (branch only, 2026-12-05)

Not deployed. **Migration 0046 is not applied anywhere.** The push used to send
`generateContentIdea(content_category)`: a free-text category (null for most
creators, so "social media") and a fixed pool of generic prompts whenever the
model or the time budget failed. No channel data reached the prompt.

- **Channel profile.** `media_kits.channel_profile` (+ `channel_profile_updated_at`)
  on the YouTube kit: niche, sub-niches, language and dialect, title style,
  formats, typical length, audience (`lib/ai/channel-profile.ts`). Built from the
  channel's title, description (contact details masked first), newest uploads
  and most-viewed of the last 50, when YouTube is connected (after the OAuth
  redirect) and weekly by the daily run. It is YouTube-derived, so it is cleared
  with the rest: 29 days (freshness job), revoke and disconnect
  (`purgeYouTubeData`), account closure (the kit is deleted). It lives in its own
  update (`clearedChannelProfile`), never inside `clearedYouTubeStats`, so a
  database without 0046 cannot fail the compliance cleanup.
- **Generation.** `lib/ai/content-idea.ts`: profile + last 10 titles + best
  performers + `recent_daily_ideas` (no repeats). A candidate must pass length,
  script (Arabic channels get Arabic), not-a-near-repeat and no-contact-detail
  checks, then a second cheap model call ("does this fit this channel?", temperature 0).
  At most 2 regenerations. **No generic fallback exists.**
- **Hard rule** (`api/cron/daily-content-suggestions`): nothing is sent without a
  push subscription, a YouTube connection, a token Google still accepts and a
  valid profile. Every skip logs its reason (`no_connection`, `token_invalid`,
  `no_kit`, `no_profile`, `already_sent`, `ai_unavailable`, `validation_failed`,
  `budget`) and the run returns the counts. Creators are served oldest-idea first.
- **Provider.** NVIDIA through `chatJson`, per §9. The model call is injected, so
  another provider is a one-function change, but it needs a key and a Privacy
  Policy update, and is the owner's decision.
- **Consequence.** With the NVIDIA model retired (§9's update) or no key, no idea
  is sent at all, instead of a generic one. Each run now also sends a creator's
  own public titles to the model without a click, unlike niche detection; the
  Privacy Policy wording is the owner's to confirm.
- **Preview.** `node --experimental-strip-types scripts/check-daily-idea.mjs`
  (scripted stand-in) or with `--live` and a key (real calls).

## 30. Newsletters no longer become deals (2026-12-05)

Cause: `ai/spam-filter.ts` refused bulk mail only when it had *no* sponsorship
wording, and a newsletter is full of it ("creators", "$4.54", "partner"), so
Suno's and ExpressVPN's mailings opened rooms. The deal then took the largest
`$` figure anywhere in the text as the offer and guessed a deliverable from any
noun ("post", "short").

- **Pre-filter before any model call** (`email/newsletter-filter.ts`, pure): skip
  on `List-Unsubscribe`/`List-Id`, `Precedence: bulk|list|junk`, an
  `X-Gmail-Labels` category, a no-reply/newsletter/marketing sender, a send
  subdomain (`news.`, `mail.`, `e.`, `email.` ...) or a mostly-footer / mass
  promotion body. A skip writes only the `inbound_emails` audit row (score 0), so
  the creator's held-mail panel lists it. A sponsor with an **open thread** is not
  cut off by these rules (a CRM stamps follow-ups with List-Unsubscribe), except a
  no-reply address. **Conflict with §5:** Gmail's category labels need the Gmail
  API, which §5 forbids, so they are read only if a header carries them; in
  practice the header, sender and body rules do the work.
- **AI classification** (`ai/email-classify.ts`, NVIDIA via `chatJson`): only for a
  *new* room. `personal_offer` creates a deal; `newsletter`/`other` do not.
  Strict JSON, temperature 0. **Fail closed:** if the model cannot answer, no deal
  is created and the creator's panel says "could not be checked, paste it into the
  Analyzer". Consequence: with the AI down, no emailed offer becomes a room.
- **Price and deliverable only when explicit** (`email/explicit-offer.ts`): the
  amount needs the model's `payment_offered` AND payment wording beside the figure
  AND no discount/subscription wording beside it; the deliverable needs
  `deliverable_named`. Otherwise `offered_amount` and `sponsorship_type` stay NULL
  (both columns are nullable; the UI shows "—").
- **Trust:** a hidden WHOIS registrant costs 10 points only on a domain under 2
  years old; older (or unreadable-age) domains get a neutral note
  (`security_check.notes`), no deduction, no warning styling.
- **No reply to a mailing address:** `unreplyableReason()` hides the composer, AI
  reply and Direct Reply for email rooms from no-reply/newsletter senders and
  refuses `sendMessage`/`generateReply` server-side.
- `scripts/newsletter-deals-audit.sql` is a read-only list of existing rooms that
  look like newsletters (headers are not stored, so it finds a subset).
- **Reasoning-model token caps (found in production logs, 2026-12-05).** The
  configured model (`openai/gpt-oss-120b` at `AI_ENDPOINT`) thinks inside
  `max_tokens` before it answers. Caps sized for the visible answer (30, 160, 200)
  produced `400 Failed to validate JSON` and then `200` with empty content, so the
  call failed. The classifier, idea, fit-check and profile calls now use generous
  ceilings (500-1600). The classifier fails closed, so a too-small cap would have
  held every emailed offer.

## 31. Content Plan: calendar, idea prep room, AI month plan (branch only, 2026-12-05, owner-requested)

Not deployed until the PR merges. **Migration 0047 (`content_plan_items`) is applied to the live project** (owner-authorised, before the deploy; additive only). It sits beside, not on, §17's `/content` ideas board (`content_items`, 0029), which is renamed "Ideas board" in the nav; the new page is `/content-plan`.

- **Data.** `content_plan_items`: owner-only SELECT under RLS, `authenticated` has no write grant, every write is service role scoped to the session's id. A trigger refuses non-creators and caps 400 items; another deletes a user's items when the account is closed (§24's `close_account`). Plan items store text the creator or the AI wrote, plus a news headline's title and publisher (no link). They hold no raw YouTube API data, so they are NOT purged on YouTube disconnect; the Privacy Policy says so (§4a, §9). The channel profile they are generated from is YouTube data and keeps §12/§29's rules.
- **AI.** NVIDIA/`AI_ENDPOINT` through `chatJson` only (§9). `lib/content-plan/generate.ts`: ~12 ideas over 30 days in one call, a code-side filter (script, repeats, contact details), then ONE batched fit check; an unverified idea is never saved. Sections (title, hook, scenes, script, thumbnail brief) are generated per section or all at once. Fail closed: no fresh channel profile means "link your channel" and Manual mode only; no generic fallback. Token caps leave reasoning room (§30). Thumbnail style is inferred from titles and stats only, and said so; there is no image generation and no image is sent to a model (`thumbnails.ts` is an unused allow-listed fetcher).
- **News.** Google News RSS for the niche, no key, cached 12 h, at most 8 items, title and source only, treated as untrusted data (fenced, fence tokens stripped). *Superseded by §51: stored headlines from the creator's niches (official feeds + GDELT); Google News is removed.*
- **Limits.** Per creator: 3 month plans and 30 section generations a day, 2 and 8 a minute, plus a write limit for saves. A global daily breaker, `CONTENT_PLAN_AI_DAILY_LIMIT` (default 200), pauses AI for everyone when spent. Input is length-capped, creator text is masked before storage and before the model, and nothing logs a prompt, script or answer (`content-plan.test.ts` guards this at source level).
- **Legal.** Privacy §4a/§7/§9 and Terms §10 describe it; both dates moved to 5 December 2026. Arabic wording for legal review is in `docs/RELEASE/CONTENT_PLAN_LEGAL_AR.md` (legal pages stay English-only, per policy).
- **Known gaps.** The per-creator AI call uses a 50 s deadline inside a 60 s function. Google News and the new YouTube fields have not been exercised live from the sandbox. A creator can have both an Ideas board item and a Content Plan item for one idea; merging the two is an owner decision.


## 32. Landing redesign with G (branch only, 2026-12-12, owner-approved)

Not deployed until the PR merges. The owner approved the redesign demo with his head and asked for it in the real site.

- **What changed:** `/` now renders `src/components/landing/redesign/LandingRedesign.tsx` between the existing `LandingNav` and `ContactFooter`. It holds G (a canvas guide that follows the visitor, speaks per section, has a ready-answers chat and a mute button), the offer playground, the one-offer story with its timeline and skip link, and the platform worlds (YouTube, Instagram, TikTok, Twitch, Kick drawn after each app's current look; marks from Simple Icons, one colour, unaltered).
- **How it is built:** the markup (`markup.ts`), the CSS (`landing.css`, every selector scoped under `.lr`, keyframes prefixed `lr-`, theme from the site's `.dark` class) and `public/landing/engine.js` are generated from the approved demo. The engine is plain JavaScript served statically (ignored by ESLint, outside the TypeScript build), binds only to the element it is given and returns a cleanup function; the component remounts it on a locale change.
- **Copy:** Arabic is written out in the engine's dictionary; fr/es/de show English, the arrangement the newer pages already use. The playground runs a client-side sample check and says so; the real evaluation stays behind sign-in (§5.1).
- **Statuses:** YouTube "Connected through the official API"; the other four "Self-reported, official link on the way" (§7). No invented stats or testimonials.
- **Removed:** `Hero.tsx`, `ProductStory.tsx`, `ValueProps.tsx` (unused after the switch).
- **Not changed:** the app shell, auth, data, Supabase and env. The app pages already use the 2026-11 identity this redesign follows.

## 33. Google / Apple sign-in, step-by-step application, platform proof, two-factor (2026-12-13, owner-requested)

- **Google / Apple** (`lib/auth/federated-core.ts`, `federated.ts`, `app/auth/federated/[provider]/start|callback`): the app runs the OpenID Connect code flow itself (basic scopes only) and never uses Supabase OAuth sign-in, so public sign-up stays off. Sign in opens only an existing account (matched on `profiles.primary_email`); Get Started creates the same `pending_verification` account and case as the email form, with `email_verified_at` set, rate limited by `access_request`. The session is opened from a server-made one-time link; its httpOnly marker (`gl_fsm`, HMAC of the session id) stops the proxy's recovery pin from treating it as a password reset (`lib/auth/session-guards.ts`). Shown only when listed in `AUTH_PROVIDERS` with keys set; until then the email form stays.
- **Two-factor** (Supabase TOTP): Settings card to turn on/off (a current code is asked to turn off); `/login/two-factor` after any sign-in; the proxy blocks everything else (API: 401 `two_factor_required`) until the session is aal2. Limit `mfa_verify`. Not yet enforced in RLS (an aal2 restrictive policy would need a migration).
- **Application steps**: each step has its own address (`?step=`), slides in with framer-motion, and G says one line per step. Creators connect a platform first (`connect` step, `lib/verification/platform-proof.ts`); submission is refused without one while any connection is available. The connect/OAuth routes accept a pending creator (`requireConnectingProfile`) and return to `/verification`.
- **Look**: Get Started chooser and "Verify it's you" follow the landing redesign (stepper, G, lifting cards, forest panel).

## 34. Passkeys and two-factor recovery codes (2026-12-22, owner-requested)

- **Passkeys** (`lib/auth/passkeys.ts`, `components/settings/PasskeysCard.tsx`, `components/auth/PasskeyButton.tsx`): Supabase Auth's own WebAuthn passkeys (experimental, supabase-js ≥ 2.105; opted into in `lib/supabase/client.ts`). Added in Settings by a signed-in person; "Sign in with a passkey" on /login. The session lands in the usual cookies and passes the same proxy gates (two-factor code, forced password change, status). Only existing accounts can add one, so public sign-up stays off. Hidden until `NEXT_PUBLIC_PASSKEYS=on` (build-time), which is set only after Passkeys are switched on in the Supabase dashboard (Authentication → Passkeys, relying party ID `greenlightadvs.com`, origin `https://greenlightadvs.com`). Do not change the relying party ID later: every passkey is bound to it. Passkeys only work on that domain, not on `*.vercel.app` previews.
- **Recovery codes** (`lib/auth/recovery-codes.ts`, `recovery-codes-server.ts`, migration 0054 `mfa_recovery_codes`, service role only): ten one-time codes (two groups of five, no look-alike characters), shown once when two-factor is turned on or renewed (renewal asks for a current code). Only an HMAC bound to the account is stored (key: service role key). On `/login/two-factor`, "Lost your phone?" takes one code: it is spent in the same write that checks it, the account's TOTP factors are removed with the admin API (the code is put back if that fails), the rest of the codes are cleared, and the person lands on Settings with a note to turn two-factor on again. Same `mfa_verify` limit. Without table 0054 two-factor works as before, just without codes.

## 35. Free-month popup, and the offer's month unlocks itself (2026-12-22/23, owner-requested)

- **Landing popup** (`components/landing/FreeMonthPopup.tsx`, rules in `lib/ui/free-month-offer.ts`): "Apply now and get your first month free", 4 s after `/` opens, once per browser (localStorage `gl.freeMonthOffer.v1`; bump the version to show a new offer to everyone). Skip/Escape/backdrop and Apply are remembered; Apply goes to `/get-started/creator`.
- **Offer accounts only (owner decision, 2026-12-23).** Apply also sets the cookie `gl_offer=free_month_v1` (30 days; `SameSite=None; Secure` on https so Apple's cross-site form POST carries it). A creator account created from that browser, by Get Started's email form or Google/Apple (`createPendingAccount`), gets `app_metadata.offer` (service-role writable only, so nobody can add it later). Creators without it get no free month.
- **Starts on approval.** `grantFirstFreeMonth` (`lib/billing/free-month.ts`) runs when a reviewer approves a creator's own case and the account carries the offer: 30 days × `FREE_MONTHS`, plan Starter → Pro (as a manual activation does), logged in `admin_actions` (`plan_change` + `renewal`, under the approving reviewer). Once per account: only while `subscription_expires_at` has never been set, as a compare-and-set (`firstFreeMonthEnd` in `lib/subscription.ts`). The approval email then says the free month started and its end date; other approval and activation emails no longer promise a free month. No migration. Best effort: a failure is logged and the admin can still activate by hand. The older application → activation-link path predates the popup and grants nothing.
- **Wording.** Terms §7 (`TERMS_LAST_UPDATED` 23 December 2026), `/plans` and the Subscription page now say the free first month is for creators who apply through the website offer, may change or end, and does not affect a month already started. Wording for legal review; §14's notice rule was not applied to this change.

## 36. Invite to join, by email or WhatsApp (2026-12-22, owner-requested)

- **Where:** an "Invite" button in the top bar, **admins only since 2026-12-25 (owner decision)**: `TopBar` renders it only for `role === "admin"` and `sendJoinInvite` calls `requireRole("admin")`, so a creator or company calling the action directly is sent to their dashboard and nothing is emailed (`components/invites/InviteButton.tsx`; on phones only its lime mark shows). The dialog picks a creator or a company, email or WhatsApp, Arabic or English, and shows a ready message the member can edit (`lib/invites/rules.ts`, `defaultInviteMessage`). The join button always leads to `/get-started/creator` or `/get-started/company`, so the invitee applies and is reviewed like anyone else; nothing about §21's review changes.
- **Email** (`lib/invites/actions.ts` → `server.ts` → `sendJoinInviteEmail` in `lib/resend.ts`, template `components/emails/JoinInvite.tsx`): sent from the platform's verified domain, `INVITE_FROM_ADDRESS` when set to an address on it, else `fromAddress()`. Abuse rules: one typed address per send, no list or import; the member's text may not hold a link or an email address (`containsLink`); `join_invite` rate limit (10/hour, 30/day per member); one email invite per address every 30 days, whoever sends it; every email has a "stop invitations" link (`/invite/stop`, a button, since mail scanners open links), which writes `invite_opt_outs`; `POST /api/invites/stop` (one-click) also exists, but since 2026-12-23 the email carries no `List-Unsubscribe` header, which marks mail as bulk. The email is sent as "<member> via Green Light" from the platform address and kept light (text wordmark, the member's words, a small outlined Apply link, a Green Light signature) so it reads as a business note rather than a promotion; no Reply-To with the member's own email, because a creator's address must never reach a company (§1), and an opted-out address is never emailed an invite again.
- **Storage** (migration 0056, service role only): `join_invites` (sender, kind, language, keyed hash of the address, Resend id) and `invite_opt_outs` (keyed hash). The address itself is never stored; the key is the service role key, as for the two-factor recovery codes (`lib/invites/tokens.ts`). Stop tokens are the hash plus an HMAC, so a link can only stop the address it was sent to. Without 0056 the email path fails closed ("not switched on yet"); WhatsApp still works.
- **WhatsApp** never reaches the server: the dialog opens `wa.me/<number>?text=` on the member's own phone with the message and the join link (an empty number lets them pick the contact in WhatsApp; a local Egyptian 01… number gets the 20 prefix).
- The admin-only `SendInviteModal` (outreach / system notification email) is separate and unchanged.

## 37. Links page, the "link in bio" (2026-12-23, owner-requested)

- `/links` (`src/app/links/`, `src/components/links/`) is the one address for Green Light's social bios: a featured button to the website, then WhatsApp, the Discord community, Instagram, TikTok and YouTube. Arabic first (`dir="rtl"`), each button with an English or handle second line. Public (`PUBLIC_PATHS`), static, no data, listed in the sitemap.
- The URLs live in `src/lib/constants/social.ts`, tracking parameters removed. The Discord link there is the community invite the owner gave for this page; `contact.ts`'s `DISCORD_INVITE_URL` (support CTAs across the app) is a different invite and was left alone. Facebook is left off while the page is suspended.
- The page has its own fixed dark look (forest night, lime), whatever the site theme: drifting light, a faint dot grid and rising sparks behind a live `GLamp` with its orbit. `GLamp` gained an optional `surface` prop for this, so it draws for the page's background instead of the site theme. G lands with a spring, waves on arrival, listens while a button is hovered and smiles on a tap. Buttons stagger in, a light follows the pointer across each card, and the website card has a turning lime edge and a light sweep. Everything still and static under `prefers-reduced-motion`.

## 38. v0.0.1: net before agreeing, next steps after an analysis, Shorts priced on Shorts (2026-12-24, owner's release plan)

The first release of the owner's Playbook plan (section 10, due 29 December 2026). Built on main beside the open PR #76, which already shows the net in the invitation accept dialog and in the analyzer's numbers; nothing here repeats those.

- **Net before agreeing** (`lib/wallet/money.ts` `creatorNetFromDollars`, the same `splitDeal` the wallet releases with): the creator sees "you receive $X after the 3% fee" in two places where they say yes to an amount. Confirming a collaboration's terms (`collab.c.confirmBodyNet`, creator side only, when terms carry an amount) and choosing "Agreed" in an in-app deal room (`dealStatus.confirmBodyAgreedNet`, creator only, when the deal has an offered amount). Emailed offers are left out: they are not paid through the wallet. The fee is `CREATOR_FEE_BPS`/`CREATOR_COMMISSION` (3%), still "to be confirmed" in the code (Playbook open decision 2).
- **Next steps after an analysis** (`components/analyzer/NextSteps.tsx`, the rule in `lib/ui/analyzer-next-steps.ts`): under "Open a deal room", a fair offer gets "Ask G how to reply", "Set your own prices" and "Analyze another offer"; a risky one (red, or a harmful sender) gets "Check the company first" (scrolls to the company check), "Ask G whether to reply" and "Analyze another offer". G's question is only pre-filled, and carries the result, never the offer text.
- **Shorts priced on Shorts** (migration 0058 `shorts_median_views`, `shorts_views_sample`, service role only): the YouTube sync takes the median views of the newest ten Shorts among the last 50 uploads (`lib/youtube/engagement.ts` `shortsMedianViews`; a Short is an upload of three minutes or less, live streams excluded, at least three needed). `pricingReach(kit, now, sponsorshipType)` uses it for a YouTube "post" (a Short) while the stats are fresh, at the existing Shorts rate per view (`YOUTUBE_SHORT_MULTIPLIER`); every other deliverable keeps its reach. Without it, the old basis (recent uploads' median at the Shorts rate) is used and the price line says so. The analyzer's "Post" now reads "Post (a Short on YouTube)". Retention follows 0023: cleared on disconnect and by the 29-day job, each as its own best-effort update.
- **Order:** apply 0058 before deploying, as always; without it the code still runs (the write, the clean-up and Discover's read skip the missing columns), Shorts just keep the old price until it is applied and a sync runs.
- **Known limits:** a regular video of three minutes or less counts as a Short (the API has no Shorts flag). `avg_views` itself is still the median of the newest ten uploads of any length, so long-video prices on a channel that also posts Shorts are unchanged by this release.

## 39. Basics pass: design, motion and flow (PR #76, 2026-12-18, brought up to date with main 2026-12-25, owner-requested)

Not deployed until the PR merges. The owner picked the "basics" level of the 2026-12-18 design review. No schema, migration, env or legal change.

- **Landing:** the headline appears whole (no word-by-word reveal, `splitH` is a no-op), its emphasis is the accent colour (no marker underline), and it is a size smaller so the call to action shows without scrolling. "Not X, Y" lines are rewritten (`whyH`, `w3h`). The platforms answer (`a4`) now says Twitch, Kick and TikTok connect by their own sign-in once switched on; the platform panel marks them "Connects through its own sign-in" when `NEXT_PUBLIC_LIVE_CONNECTIONS` lists them (passed to the engine as `opts.live`). A new FAQ (`q5`/`a5`) says how Green Light makes money and links `/how-money-works`. On a phone the nav uses main's round sign-in button (#87; this PR's own one was dropped in the merge), and G's bubble no longer flips up over the hero text.
- **`/how-money-works`:** public (added to `PUBLIC_PATHS`), explains Terms clause 6 in plain words; every figure comes from `lib/plans` and `lib/wallet/money`. Linked from the wallet and the landing FAQ.
- **Navigation:** new sections `money` (wallet, subscription) and `more` (pricing, download, support). `more` folds under one row that opens on its own pages and carries their unread count. Link lists per role are unchanged.
- **Analyzer:** steps show while it runs, the result lays out offered vs fair range vs recommended vs what the creator keeps after the fee (`offered_amount_usd` is returned for display only, never signed), and "Open a deal room" is the primary button.
- **Other:** the invitation accept dialog shows the net amount after the creator fee; the dashboard "room" KPI is reworded; the wallet has a loading state and an empty state with a next step; a visual-only toast (`Toaster`, `showToast`) repeats success messages; the game lists slide open in classification.
- **Motion:** signed-in pages keep the background light still (`AppBackdrop still`); after the first page of a visit, pages arrive with a short fade instead of the cascade (`data-shell-seen`).
- **Radii:** one family: cards `rounded-card` (24px), inner blocks and inputs `rounded-control` (14px), buttons and chips pills. `rounded-xl`/`rounded-2xl` are gone from the app; chat bubbles keep their own shape.
- **Screenshot reader (owner decision 2026-12-18: no monthly cost):** the analyzer reads an offer screenshot in the person's own browser and puts its text in "The offer" (and the first email address in "Who sent it" when that is empty); they check it, then analyze as usual. The picture is never uploaded or stored, so the AI path stays text-only (§9) and the Privacy Policy needs no change.
  - Engine: PaddleOCR PP-OCRv5 Arabic model (reads Arabic, Latin, digits; Apache-2.0) on ONNX Runtime Web's plain WebAssembly build through `ppu-paddle-ocr` (MIT). PP-OCRv6 was tried first: its dictionaries hold no Arabic letters. Files: `lib/ocr/read-image.ts`, `lib/ocr/arabic-order.ts` (puts right-to-left lines back in typing order; tested), `components/analyzer/ScreenshotReader.tsx` (pick or paste).
  - Hosting: models in `public/ocr/` (committed, ~12.8 MB, hashes in `NOTICE.txt`); the runtime is copied from node_modules to `public/ort/` by `scripts/copy-ort-wasm.mjs` before dev and build (git-ignored). Nothing is fetched from a third party. The first read downloads ~25 MB, then the browser caches it. `ocr/` and `ort/` are excluded from the proxy matcher.
  - Config: CSP `script-src` gains `'wasm-unsafe-eval'` (WebAssembly compile only); `turbopack.resolveAlias` points `onnxruntime-web` at `ort.wasm.bundle.min.mjs` (12 MB runtime instead of the 23 MB WebGPU one).
  - Limits: a mixed Arabic and English line can lose a word, and a long English line can lose a space, which is why the text goes in the box for the person to check rather than straight to analysis. Tested on rendered screenshots in Node with the same runtime build; not yet in a real browser.

## 40. "Know your worth" calculator, live-mention price fix, preview gate removed (2026-12-25, owner-requested)

- **`/know-your-worth`** (public, in `PUBLIC_PATHS` and the sitemap): a creator picks a platform and types average views (average live viewers on Twitch/Kick), followers, YouTube Shorts views (optional), niche and audience region, and sees a fair price range per deliverable as they type. All arithmetic is `lib/worth/calculator.ts`, which calls the analyzer's own `fixedPrice()` (no new formula); it runs in the browser, nothing is sent or stored. Typed numbers count as self-reported, no target countries, no engagement (normal). Linked from the sidebar (creators and admins, Deals section, `nav.knowWorth`) and from the landing's "Try the Co-Pilot" card (`kywL`). Text in `i18n/dictionaries/worth.ts` (English and Arabic written out; fr/es/de reuse English).
- **Fix:** `fixedPrice()` priced a live mention (basis `live`) on the follower floor, or $25 with no followers; it now uses the live-viewers price and takes the floor only when the basis is `followers`.
- **PR #65 leftover removed:** the `claude/uicheck-*` branch switch in `app/preview/layout.tsx` is gone; `/preview` is back to its own rule (no Supabase config, or `NEXT_PUBLIC_ENABLE_UI_PREVIEW=1`).

## 41. Campaign report (2026-12-25, owner-requested)

Not deployed until the PR merges. **Migration 0059 is not applied anywhere.** A marketing reel (around 10 January 2027) promises companies "each creator's views, how many clicked, and your cost per view"; this is that report.

- **Where:** `/briefs/<id>/report` (`app/(app)/briefs/[id]/report/`, `components/campaign/CampaignReportView.tsx`). The company that owns the brief, or an admin read-only; anyone else gets a 404. The brief is read with the caller's own client first, then `loadCampaignReport` (`lib/campaign/server.ts`) reads with the service role, scoped to that brief. Linked from the brief page ("Campaign report", once published) and from a collaboration's side column (company and admins).
- **Who is in it:** the brief's collaborations that are `active` or `completed` (agreed). Posted videos are their deliverables' `submission_url`s.
- **Views** (`lib/campaign/report.ts` `parseVideoUrl`, server `readViews`): only the platforms' own counts. YouTube: public `videos.list` with `YOUTUBE_API_KEY`; a video on a channel other than the creator's connected one is `other_channel` and not counted (a creator with no connected channel gets the public count). TikTok: `video/query` with the creator's own connected token, so only their own videos come back. Twitch: Helix `videos?id=` with the creator's token; another channel's VOD is not counted. Anything else (Instagram, Kick, short links) is `unsupported`. Every post shows why it was or wasn't counted; a creator with nothing counted shows "Not available", never 0. Counts are cached in `campaign_view_snapshots` for 3 hours (15 minutes after a failure), and a failed read keeps showing the last good count.
- **Clicks** (`/go/<code>`, `app/go/[code]/route.ts`, public, `noindex`, disallowed in robots): the company sets one destination page per campaign (`campaign_tracking`, https only, never a `/go/` link; `saveCampaignDestination`, company owner, `collab_write` rate limit); each agreed creator then gets a random 8-character code (`campaign_links`), shown to the creator on their collaboration page and to the company in the report. A visit is counted once per visitor per link per UTC day (`campaign_link_clicks`, primary key link + visitor): the visitor is an HMAC (service role key) of day + IP + browser string, so nothing raw is stored and it can't be linked across days. HEAD requests, link previews and bots (`isCountableVisit`) are redirected but not counted.
- **Cost:** what the company pays for that creator: the live escrow's amount + company fee (`deal_escrows`, held or released), else the agreed amount + the 4% company fee ("not paid through the wallet yet"). **Cost per view** = cost ÷ counted views. The campaign total divides only the cost of creators whose views were counted, and says how many were left out.
- **Without 0059:** views (uncached) and cost still work; clicks show "not switched on yet"; `/go/<code>` is a 404 and the creator's link panel is hidden.
- **Not done yet:** Instagram/Facebook/Kick views, a view history over time, export. Text in `i18n/dictionaries/campaign.ts` (English and Arabic; fr/es/de reuse English).

## 42. Reply tracking for invites (2026-12-25, owner-requested)

Not deployed until the PR merges. No migration, no env change, nothing sent.

- **Where:** `/admin/replies` ("Reply tracking" / "تتبع الردود", admin section of the sidebar). `requireRole("admin")` on the page and on its one action, so nobody else can read it, even by calling the action directly.
- **What it shows:** each email invite from §36 (newest 100): creator or company, language, when and by whom it was sent, the recipient, subject and Resend's delivery status (`last_event`: delivered, opened, bounced …), whether the address pressed "stop invitations", and every reply. "Show the invite as sent" loads the email's own HTML from Resend on demand and draws it in an `<iframe sandbox="">` (no scripts, forms or navigation), after `safeInviteHtml` strips script-like tags, inline handlers and link targets and adds a CSP that loads only images and inline styles. WhatsApp invites are not recorded (§36), so they are not listed.
- **Where the data comes from:** `join_invites`/`invite_opt_outs` (0056) for the rows; everything else is read from Resend each time the page opens (`lib/invites/resend-read.ts`, GET only, one request at a time with a ~0.5s gap, one retry on 429): the sent list for recipient, subject, status and Message-ID; the received list since the oldest invite; the full content of up to 20 matched replies. Nothing new is stored, so the 0056 rule that the address is never kept still holds. Resend keeps email 30 days; an older invite shows its row without address, email or replies.
- **How a reply is matched** (`lib/invites/replies.ts`, tested): a received email whose sender address, normalized like the invite's, has the invite's keyed hash belongs to the newest invite to that address sent before it ("From the invited address"); its In-Reply-To/References naming the invite's Message-ID marks it "Reply to the invite". An email from another address whose subject is "Re:/رد: <invite subject>" counts only when those headers confirm it. Automatic replies (Auto-Submitted, out-of-office subjects) are tagged.
- **Reply text** is shown as plain text (React-escaped, `whitespace-pre-wrap`): no HTML, remote images, scripts or clickable links. The reply's own words are shown, and the quoted history (English "On … wrote:", Gmail's Arabic "في … كتب/تمت كتابة …:", "> " lines) folds under "Show the quoted message".
- **Unchanged:** the §5 intake still handles mail to `deals@` exactly as before (role-mailbox forward to `ROLE_MAILBOX_FORWARD_TO`, or recorded as unrouted); this page only reads.

## 43. Price and views forecast before a company offers (2026-12-26, owner's release plan v0.1.0)

Not deployed until the PR merges. **Migration 0060 is not applied anywhere.**

- **Where:** inside "Send an offer" on `/discover` (`components/deals/OfferForecast.tsx` in `discover/OfferPanel.tsx`). It follows the deliverable, the company's amount and its target countries as they are typed, before the Co-Pilot preview. It runs in the browser; nothing is sent or stored.
- **Price:** `lib/deals/offer-forecast.ts` calls `fixedPrice()` on the same input the preview builds: `evaluationInputFromKit` is now shared with `buildEvaluationInput`, and both price on the kit `pickOfferKit` picks (most average views, kits without a figure last; the preview used to read `avg_views desc` with nulls first, so a kit with no views could win). The forecast and the preview cannot show two fair prices.
- **Expected views:** only the platforms' own counts (fresh sync) or the creator's typed figure, labelled. The range is the middle half (25th–75th percentile) of the same uploads the median comes from (0060: `recent_views_low/high`, `shorts_views_low/high`; `youtube/engagement.ts` `viewsSpread`, at least 3 counts). A Short uses Shorts figures only; long videos never stand in. A live mention shows average live viewers (typed). Story views, "other", and a creator with no numbers show "Not available" with the reason. With a median but no range yet, it shows the median and says the range comes after the next sync.
- **Also shown:** where the company's amount sits against the fair range (below, inside, above) and the cost per 1,000 expected views of that amount (or of the recommended price).
- **0060:** four integer columns on `media_kits`, written by the server only: the YouTube sync and the TikTok/Twitch/Facebook connect sync (`connect/providers.ts` `recentSpread`), each as its own best-effort write. YouTube's are cleared with the other synced stats at 29 days and on disconnect (`clearedViewsSpread`); a disconnected TikTok/Twitch/Facebook account clears its range with its median. Without 0060 everything runs and the forecast shows medians only.
- **Known limits:** Instagram and Kick have no synced views, so their forecast is the creator's typed figure. The range is the creator's recent spread, not a promise for a sponsored post.

## 44. A push when Gmail's forwarding confirmation arrives (2026-12-27, owner-requested)

The confirmation (§28) was stored and its "Approve in Gmail" button shown in the Deal Inbox, but nothing told the creator, who waited for a notification. The intake now sends a Web Push (`pushForwardingConfirmation`, tag `gmail-forwarding`, opens `/inbox`) once the delivery is recorded. Fixed text, no address or link in it; the server still never visits the link. Only devices with notifications on get it. Setup guide step 3 now describes the button, not a code. No migration, no env change.

## 45. Replies from a Manual Analyzer room are emailed, with limits (2026-12-27, owner decision)

`sendMessage` used to relay only into rooms the email intake opened, so a Manual Analyzer room stored the reply, emailed nobody, and still said "on its way to them". The owner decided to open it with limits. The address there was typed by the creator, so until it has written to them (`hasWrittenToCreator`: an `inbound_emails` row with a room) a message is a **first contact** (`lib/email/first-contact.ts`, `first-contact-server.ts`), settled before anything is stored:

- the creator sees the address and confirms (`ConfirmFirstEmail`, `confirm_email=1`);
- one message per creator and address, across rooms, until the address replies (a permanent relay failure does not count);
- 5 a day per creator (`analyzer_first_email`), 50 a day for the platform; a short lock stops two presses passing together;
- refused for a red or harmful deal, a no-reply/newsletter or platform address, text with a link, or an address on `invite_opt_outs`;
- the email says why it came and carries the `/invite/stop` link, whose list now covers invitations and first contacts.

A refused message is not stored: the words go back in the box with the reason. Reads fail closed. Masking, BCC and Reply-To are unchanged, so the sponsor's answer reaches the alias and joins the same room without Gmail forwarding; from then on it is an ordinary email room. Messages written before this are not sent afterwards. No migration, no env change.

## 46. Claude connector, read-only (2026-12-27, owner-requested)

Live since 2026-12-27 (PR #102; migration 0063 applied to the live database). Green Light can be added to Claude as a connector (a remote MCP server). Built to Anthropic's connector docs (claude.com/docs/connectors/building/authentication, /submission, /review-criteria) so the same server works as a custom connector added by URL and, later, as a directory submission.

- **Server:** `POST /mcp` (`app/mcp/route.ts`), Streamable HTTP, stateless, plain JSON answers; `GET` is 405 (no event stream). JSON-RPC in `lib/mcp/protocol.ts` (initialize, ping, tools/list, tools/call; versions 2025-11-25, 2025-06-18, 2025-03-26; batches refused). Every request needs a Bearer token; without one it answers 401 with `WWW-Authenticate: Bearer resource_metadata=…`, which is how Claude starts the sign-in.
- **Sign-in (OAuth 2.1 + PKCE S256), `lib/mcp/oauth-core.ts` (pure, tested) and `oauth-server.ts`:** discovery at `/.well-known/oauth-protected-resource` (and `/mcp` path form) and `/.well-known/oauth-authorization-server`; issuer and resource follow the site's canonical origin and its www/bare twin (`allowedOrigins`). Dynamic Client Registration at `/oauth/register` is **stateless**: the client id is the signed registration, so directory traffic writes nothing. Only Claude's callbacks (`https://claude.ai/api/mcp/auth_callback`, the claude.com twin) and loopback addresses (Claude Code, MCP Inspector, any port) can be registered. `/oauth/authorize` checks the request and keeps it in a 15-minute signed httpOnly cookie (`gl_mcp_authz`, path `/oauth`), because login and two-factor keep only a path; an unknown client or return address is shown on the consent page, never redirected to. `/oauth/consent` is not public (login first) and shows the client, account, return host and what Claude can and cannot do; Allow/Cancel are server actions that return the address and the page navigates (the CSP has `form-action 'self'`). `/oauth/token` (form-encoded): one-time code (10 min, single use, a reuse revokes the grant) → 1-hour HMAC access token naming the grant + 60-day refresh token, rotated on every use, a reused one revokes the grant; RFC 6749 errors (`invalid_grant`). `/oauth/revoke` per RFC 7009. Keys are derived from the service role key (`deriveKey`, labels `client` and `access`).
- **0063:** one row per Allow; hashes only (code, current and previous refresh token), no access token, no tool output. Service role only, RLS on, no grants to anon/authenticated. A trigger deletes a person's rows when the account is closed (0047's pattern). A disconnect keeps the app name and dates and clears every hash. Without 0063 the endpoints answer "not switched on yet" and Settings says so.
- **Every call** re-checks the grant and the account (`accountBlock`: banned, pending, forced password change, creator subscription lock, the same gates as `loadApiSession`), so Settings → Claude → Disconnect stops Claude at once.
- **Tools (`lib/mcp/tools.ts`):** `analyze_on_green_light` (links to /analyzer, /media-kit and /know-your-worth; computes nothing), `list_my_deals` / `get_deal` (only rooms where the caller is the creator or the company; messages as stored, masked again; plain results the deal room shows, plus the room's link), `suggest_reply` (`planNegotiation`, taking an optional client; returns only the stage, the sponsor's offer, the figures safe to state, the sponsor's latest words and the draft, never the rate's factors, assumptions or range; a private minimum is used and never stored, logged or returned), `get_my_content_stats` (YouTube from `media_kit_videos` + the fresh channel profile; TikTok `video/list` and Twitch Helix `videos` read live with the creator's token, not stored; summaries via `content-analytics.ts`), `get_my_content_plan` (`content_plan_items`, up to 92 days, with each `item_id`), `add_to_content_plan` (owner-requested 2026-12-28: up to 31 items a call, a week back to a year ahead, cleaned and masked by `plan-input.ts` with the site's own `rules.ts`, same day + title skipped, saved as `source: ai`, spends `content_plan_write`), `update_content_plan_item` (only the fields sent change, own items only, `destructiveHint: true` because it can overwrite text) and `delete_content_plan_item` (owner-requested 2026-12-28: one own item, only with `confirmed_by_creator: true` after the creator asked and said yes; the only `.delete()` in the tools). Both find the item by `item_id` or by `day` (+ `title_contains`) via `pickPlanItem`, which never guesses: several or none come back listed for Claude to ask. Plus `save_my_style` / `get_my_style` (§47). Creator-only tools refuse other roles with a plain message. Every call spends `mcp_call` (300/hour, 2,000/day).
- **Connector address is `https://www.greenlightadvs.com/mcp`:** the apex domain 308-redirects to www at Vercel's edge, and Claude's "Add custom connector" check does not follow a redirect ("Couldn't find an MCP server at this URL", owner's report 2026-12-27). `/claude` shows the address from the host it was served on (`connectorOrigin`), so it always shows the serving twin; the OAuth metadata already answers per host.
- **Analysis stays on the site (owner's decision, 2026-12-27, after go-live):** `analyze_offer`, `get_my_rates` and `calculate_worth` were removed so Green Light's pricing and risk method never leaves the platform; Claude links to the Analyzer instead. `protocol.test.ts` fails if `tools.ts` imports the evaluator, the forecast, the worth calculator or the security check, or returns the negotiation factors.
- **Privacy:** verified audience-country percentages (YouTube Analytics) never leave through a tool. Nothing a tool receives or returns is logged (`protocol.test.ts` checks the source). Privacy Policy §4b (both languages) and lines in §5, §7, §9; `PRIVACY_LAST_UPDATED` 27 December 2026; `PRIVACY_CONSENT_VERSION` unchanged (no re-acceptance prompt; owner/lawyer decision).
- **Pages:** `/claude` (public, sitemap; setup steps and what each tool does), Settings → Claude card (`ClaudeConnectionsCard`, list + Disconnect). Text in `i18n/dictionaries/claude-connector.ts` (English and Arabic; fr/es/de reuse English). `PUBLIC_PATHS` gains `/claude`, `/mcp`, `/.well-known`, `/oauth/authorize|register|token|revoke`; robots disallows `/oauth/` and `/mcp`.
- **Checked:** the whole flow (register → authorize → login gate → consent → Allow → token → initialize → tools/list → every tool → refresh rotation → refresh and code reuse revoking) against `next dev` and an in-memory stand-in for Supabase; not against the live database, Claude itself, TikTok or Twitch.
- **Directory submission (the owner's to do):** needs a paid Claude plan; submit at claude.ai/directory/manage with `https://<site>/mcp`, docs `/claude`, privacy `/privacy`, an icon, and a test account if Anthropic asks for Verified review.

## 47. Creator content style profile (2026-12-27, owner-requested)

Not deployed until the PR merges. **Migration 0064 (`creator_style_profiles`) is not applied anywhere.** The owner asked that Green Light's AI work from "the creator's brain" that Claude holds. Claude's memory can't be read by another site, so the creator asks Claude to send it: the connector gains one write tool, and the creator can also write or edit the profile by hand.

- **Data (`lib/style/profile.ts`, pure, tested):** `CreatorStyle` = tone, audience, language, dialect, content_types[], topics[], avoid[], posting_times, title_style, signature[], sponsorship_fit, notes, each length-capped. `readStyle` drops any line that reads as a personal matter (health, money, family/private life, beliefs; English and Arabic word list, errs toward dropping), masks contact details, and reports what it dropped. `styleBlock` fences it as untrusted prompt lines; `voiceLine` is tone + language only.
- **Storage (`lib/style/server.ts`):** table `creator_style_profiles` (service role only, creators only via trigger, `style` jsonb ≤16 KB, `source` claude|manual, purged on account closure). Each save is a new row; the last 5 versions are kept. Every function tolerates 0064 being absent.
- **Connector:** `save_my_style` (`readOnlyHint: false`, `destructiveHint: false`, `idempotentHint: true`; creator only; spends `style_write` 30/hour 100/day) and `get_my_style` (read-only, `mcp_call`). The OAuth scope stays `read` so existing connections keep working; the consent page and /claude now say Claude can save your style when you ask.
- **Site:** Settings → My content style (`StyleProfileCard`, creators only): view, edit (lists one per line), delete with a confirm. Server actions in `settings/style-actions.ts`.
- **Platform AI:** the Content Plan (month plan, batch fit, sections via `channelData`), the daily idea (prompt + fit check) and the creator's negotiation reply draft (`voice`) use it when present; nothing changes without one. It never reaches a company-side view.
- **Privacy:** §4b "Your content style" and a §9 retention line, both languages.

## 48. YouTube long videos and Shorts each get their own average (2026-12-28, owner-requested)

- **Why:** `avg_views` / `recent_median_views` were the median of the newest ten uploads of any length, so a channel that posts Shorts had its long-video price mixed with Shorts, and the Shorts median (0058) came only from the Shorts that happened to be among the last 50 uploads, told apart by length. The Media Kit card showed only the mixed number.
- **Now** (`lib/youtube/client.ts`, `engagement.ts` `splitLongAndShorts`): the sync also reads YouTube's own system playlists, `UULF…` (long videos only) and `UUSH…` (Shorts only), the channel id with `UC` swapped for the prefix, 1 quota unit each, plus one `videos.list` for any of their videos older than the last 50 uploads. `recent_median_views` and `recent_views_low/high` are the newest ten long videos; `shorts_*` the newest ten Shorts (three needed, as before). These lists are not in YouTube's documentation: when either fails for anything but a 404, or both 404, the old length rule (three minutes or less = Short) is used; a 404 on one list with the other read means the channel has none of that kind.
- **`avg_views`** is the long-video median; a channel with no long video keeps the median of all its recent uploads there, so a video deal is still priced, while `recent_median_views` is null and the card says there are no long videos. Engagement still uses the newest ten uploads of any kind.
- **Card:** a synced YouTube card shows two read-only boxes, long videos and Shorts. Pricing is unchanged in code: a YouTube "post" (a Short) is priced on `shorts_median_views`, everything else on `avg_views`. No migration.

## 49. v0.1.1: "Verified by Green Light" badge, deal progress and money status in the Deal Room (2026-12-28, owner's release plan, due 12 January 2027)

Not deployed until the PR merges. No migration, no env change.

- **What the badge means (`lib/verified/rules.ts`, pure, tested):** both of (1) an approved `creator_kyc` case, i.e. a person on the team reviewed the ID documents (a manual document review, so nothing says "identity verified"), and (2) at least one platform connected through its own sign-in whose numbers synced in the last 30 days (YouTube `youtube_stats_synced_at`, the rest `stats_synced_at`). The account must be an active, unbanned creator. Worked out on every view from the rows; nothing is stored, so a badge lapses by itself.
- **Reads (`lib/verified/server.ts`):** service role, scoped to one profile id or slug (or the ids on a Discover page), returning only the review date, platform names and sync dates. Any read error means no badge.
- **Where it shows:** the media kit card (`VerifiedCard`: status, what's left with links to `/verification` and the connections, the badge page link and image); `/p/<slug>` (tag under the name); Discover cards (`verifiedIds`); the public badge page `/p/<slug>/verified` (public via the `/p` prefix, `noindex`, says what was checked and when, and what the badge doesn't mean: no guarantee of results or payment, no deal money held); and the badge PNG `/p/<slug>/verified/badge` (`next/og`, English only, 404 once the badge lapses, cached at most an hour).
- **Admin-created creators** (no verification case) get the badge only after they open a creator review at `/verification`, which already works for active accounts.
- **Deal progress (`lib/deals/progress.ts`, pure, tested; `components/deals/DealProgressCard.tsx`):** at the top of every Deal Room, for both sides. Emailed/analyzer rooms: Offer → Talking → Agreed → Paid, and the sponsor pays the creator directly outside Green Light. Discover rooms: the same steps, with the existing `wallet.escrow.direct*` wording. Rooms a collaboration opened: the contract's steps (terms → platform fee → draft → company pays → creator confirms → published, from `collab/payments.ts paymentStage`), the amounts (fee, what the creator receives) and the deadline that matters now (review 3 working days, payment 5, receipt 3), with a link to the collaboration page, where the buttons stay. The room settles deemed approvals (`applyDeadlines`) before reading, as the collaboration page does. While `WALLET_PAUSED`, the old escrow panel is hidden from the room because the card says the same. Text in `i18n/dictionaries/verified.ts` and `deal-progress.ts` (English and Arabic; fr/es/de reuse English).

## 50. v0.1.2: follow-up reminders, content review in the Deal Room, G shows the calculation (2026-12-28, owner's release plan, due 19 January 2027)

Not deployed until the PR merges. No migration. One new cron (`vercel.json`, needs `CRON_SECRET` like the others).

- **Follow-up reminders (`lib/reminders/rules.ts`, pure, tested; `server.ts`):** worked out from the rows each time, nothing stored. An open room whose last word (not the Co-Pilot's summary) is the other side's and 2 to 30 days old ("waiting for your reply"; no-reply/newsletter and harmful senders skipped, rooms with a collaboration follow its steps instead); for collaborations, the side that acts gets: fee due (company), draft to review with its deemed-approval time (company), delivery date within 2 days or passed (creator), pay by (company, 5 working days after the last approval, or a disputed transfer), confirm receipt by (creator), publish (creator). Shown as "Waiting for you" on both dashboards (`RemindersPanel`, nothing when empty). `server.ts` filters every query to rooms and collaborations where the profile is a party, so the cron's service role reads nothing else, and reads no message text beyond spotting the Co-Pilot summary.
- **Morning cron `/api/cron/follow-up-reminders` (06:30 UTC):** first settles 0062's deadlines on every active collaboration (`collab_apply_deadlines`: deemed approval and deemed receipt now happen even if nobody opens the page), then sends one Web Push per person with notifications on whose list has something for today (`pushToday`: a reply wait on its 2nd and 5th day, a deadline within a day either side; fee/publish never push). The push is a count only (`followUpReminderCopy`), no names, addresses or amounts.
- **Content review before posting (`components/collab/DraftReviewPanel.tsx`):** a room opened by a collaboration shows its deliverables with the draft link or note, the company's review deadline ("after that it counts as approved", clause 4.2), "approved automatically" for a deemed approval, and the change request; the creator submits and the company approves or asks for changes from the room with the collaboration page's own actions (`submitDeliverable`, `reviewDeliverable`), so 0026/0062 stay the only rule. The collaboration actions now also revalidate the room and the dashboard.
- **G shows the calculation (`lib/ai/price-steps.ts`, pure, tested; `components/analyzer/PriceSteps.tsx`):** under the analyzer's price and in the creator's Deal Room, a folded "How G got this price": the reach and where it came from (`views_source`/`followers_source`, now returned by `kitPricingFields`, never used in pricing or sent to the model), niche, deliverable, audience, channel size, engagement, the sponsor's countries, the follower floor or the creator's own price, and the result, each with which way it moved the price. No rate, multiplier, CPM or weight leaves the server (`price-steps.test.ts` checks). In the room the steps use today's numbers, and say so when they no longer end on the stored price.
- Text in `i18n/dictionaries/reminders.ts`, `draft-review.ts`, `price-steps.ts` (English and Arabic; fr/es/de reuse English).

## 51. News for every niche, and "a video from today's news" (2026-12-28, owner-requested)

Live since 2026-12-28 (PR #113); migration 0065 (`creator_news`) applied to the live database on the owner's yes. The owner asked for news from every niche (not only gaming), matched to each creator's own niche and game, fetched automatically every day, with a ready script G writes from a headline that the creator adds to the Content Plan or turns down.

- **Sources:** the official feeds (§20, unchanged) plus **GDELT DOC 2.0** (`lib/news/gdelt.ts`): free, no key, terms allow commercial use with a citation and link to gdeltproject.org (`GDELT_ATTRIBUTION`, shown by `GdeltCredit` wherever a GDELT headline appears). Google News is gone from the Content Plan: its RSS is licensed for personal, non-commercial use only.
- **Topics (`lib/news/topics.ts`, pure):** each taxonomy id (0033) has English search phrases and English + Arabic title words. GDELT searches whole (machine-translated) articles, so a "Free Fire" search returned fireworks and egg prices when checked on 2026-12-28; a headline is stored only when its own title names the topic (`titleMatches`, Arabic letters folded). `other`, `just_chatting`, `variety`, `other_game` are never searched; an admin-added term is searched by its English label.
- **A creator's niches:** `creator_news_interests` when they chose in Settings → News for your niche (`NewsInterestsCard`, up to 12), otherwise detected (`detectInterests`): profile games and categories, then the YouTube channel profile's niche and sub-niches, games first.
- **Daily refresh:** `/api/cron/news-refresh` is now in `vercel.json` (05:23 UTC, before the daily idea). On by default; `NEWS_MONITORING_ENABLED=0` switches it off. Official feeds first, then one GDELT search per niche any active creator follows, longest-unfetched first, 5.5 s apart, until the 280 s budget is spent or GDELT answers 429 (the run stops; the rest go first next day). Headline, link, publisher domain (`news_items.publisher`, 0065), date and tags (`[term, lang_ar|lang_en]`); 60-day retention as before. Works before 0065 too (stores without the publisher).
- **Content Plan month plan:** `context.ts` reads the creator's niches' stored headlines from the last 7 days (`headlinesFor`), at most 8, title and publisher only.
- **"A video from today's news" (`NewsIdeaCard`, top of `/content-plan`):** when nothing was offered in the last 20 hours, the card asks for one as it opens (`generateNewsSuggestion`: `news_script` 2/min 4/day + the Content Plan's global breaker, then one model call). `lib/news/script.ts` gets up to 6 headlines from the last 3 days never offered to this creator, the channel data and style (`channelData`), picks one or none (`pick: 0`) and writes title, idea, hook, script in the channel's language and voice; strict parse, contact details masked, wrong-language scripts refused. Saved in `creator_news_suggestions` (pending). "Add to my plan" (`answerNewsSuggestion`, `news_write`) inserts a Content Plan item on the nearest free day from tomorrow (`drafting`, `source: ai`, headline as `news_refs`); "Not interested" marks it declined, and the `(user_id, url)` unique key means that headline is never offered again. Needs a fresh YouTube channel profile, like the rest of the Content Plan.
- **0065:** `news_items.publisher`; `creator_news_interests` and `creator_news_suggestions`, service role only, creators only (trigger), purged on account closure (0047's pattern). Every function tolerates 0065 being absent (the card and Settings card stay quiet / say "not switched on yet").
- **Privacy:** §4a (both languages) describes GDELT, the niches, the daily suggestion and what is kept; §7 names The GDELT Project instead of Google News. `PRIVACY_LAST_UPDATED` 28 December 2026; consent version unchanged.
- **News cards with a picture (PR #118, live since 2026-12-28; migration 0069 `news_images` applied on the owner's yes):** the owner saw the old official-headlines list (`OfficialNewsPanel`, §20) still at the top of `/content` and asked for news that looks good: picture, headline, short summary. `OfficialNewsPanel` and its `content.news` strings are gone; `/content` shows the same `NewsIdeaCard` as `/content-plan`. The card shows the article's own share picture (GDELT's `socialimage`, kept in `news_items.image_url`, or the article's `og:image`), source and date, the headline, G's 1-2 line summary in the creator's language and a link to the source; a missing or broken picture shows a plain panel with the source's name, never a picture from elsewhere (loaded by link, `referrerPolicy=no-referrer`). Before writing, `readArticle` reads the top of each candidate's public page (https only, no IP or internal host, 5 s, 400 KB, HTML only; `lib/news/article.ts`, meta tags only) for its description and picture; the description is fenced in the prompt and feeds the summary, which is optional (a missing one leaves the card without it). `creator_news_suggestions.image_url` / `summary`. Works before 0069 (no picture, no summary). GDELT gets 25 s per request (every request timed out at 10 s from Vercel on 2026-12-28) and the cron and `/admin/news` run up to 300 s (fluid compute is on, default 300 s).
- **Not checked live:** GDELT could not be reached from the sandbox's own network and answered 429 to a shared proxy address; whether Vercel's addresses get 429 too is unknown until the first scheduled run (`news.gdelt_rate_limited` in the logs). The card and the Settings card were not seen in a browser against the live database.

## 52. The creator's voice, learnt from their own videos (2026-12-28, owner-requested)

Live since 2026-12-28 (PR #114); migration 0066 (`creator_voice`) applied to the live database on the owner's yes. The owner: style is not titles, it is how the creator opens a video, narrates and talks. No creator had a §47 style profile (0 of 14 on 2026-12-28), and the Content Plan wrote in a generic voice from 15 YouTube titles.

- **Why upload, not YouTube captions:** `captions.download` needs the `youtube.force-ssl` scope ("manage your YouTube account"), a reconnect for every creator and Google's review, and costs 250 quota units a video (about 4 creators a day on the default 10,000). TikTok and Twitch offer no transcript at all. So the creator picks 3 to 5 of their own videos in Settings → Your voice in videos (`VoiceCard`).
- **Flow:** consent box (required, sent as `consent=yes`, stored as `consented_at`) → the browser decodes the file and keeps the first 90 s at 16 kHz mono (`lib/style/opening-audio.ts`, `wav.ts`; the video never leaves the device, files over 400 MB refused, silence refused) → `POST /api/style/voice-sample` (creator only, ≤4 MB WAV, `voice_transcribe` 6/h 12/day + a global `VOICE_TRANSCRIBE_DAILY_LIMIT`, default 90 under Groq's free 100 a day) → Groq Whisper `whisper-large-v3-turbo` (`lib/style/transcribe.ts`; key `GROQ_API_KEY`, or the AI key when `AI_ENDPOINT` is Groq; language hint from the channel profile) → the text, masked, in `creator_voice_samples` (≤5, trigger). The sound is held only for that request; nothing logs sound or text.
- **Learning (`learnMyVoice`, `voice_learn` 3/h 6/day + the Content Plan breaker):** one model call over the samples (`buildVoicePrompt`, fenced) returns hook type, opening lines, dialect, slang, pace, humour, segments, ending, call to action; code adds words per second and three real openings word for word (`pickExamples`, personal sentences dropped). Saved in `creator_voice_profiles`; editable and deletable from the card (`saveMyVoice`, `deleteMyVoice`).
- **Use:** `voiceBlock` goes into every Content Plan prompt (`channelData`), the daily idea and G's news script (§51, via `channelData`; the news script runs `voiceOf` too: one retry, then no card). Reply drafts to sponsors use only the dialect and humour (`voiceReplyLine`) when no §47 style exists. `checkVoice` (deterministic) refuses formal Arabic for an Egyptian creator and a 15-second hook far from their pace; `generateSections` retries once with the reason, then reports the engine unavailable, so a draft that does not sound like them is never shown.
- **0066:** `creator_voice_samples`, `creator_voice_profiles`; service role only, creators only, purged on account closure. Tolerated when absent ("not switched on yet").
- **Privacy:** §4b "Your voice in videos", Groq in §7 and a §9 line, both languages; `PRIVACY_LAST_UPDATED` 28 December 2026; consent version unchanged (the feature asks its own consent).
- **Not checked live:** no Groq key was available, so no real transcription was made; decoding was not tried in a phone browser (large videos may not decode on low-memory phones; the card says so).

## 53. "Content creation" section in the menu (2026-12-28, owner-requested)

No migration, no env change.

- **Menu (`components/dashboard/nav.ts`):** a new creator section `create`, labelled "صناعة المحتوى" / "Content creation" (`nav.sectionCreate`, all five dictionaries), between Deals and Profile. It holds the Content Plan, the ideas board and the new **My style** page. "Profile & content" is now "Profile" (Media Kit, portfolio). The G room (§54, its own PR) stays a separate item, as the owner asked.
- **My style (`/my-style`, `MyStyleView`, creators only):** the three cards G learns a creator's content from, moved out of Settings unchanged: My content style (§47), Your voice in videos (§52) and News for your niche (§51). Their actions still live in `app/(app)/settings/*-actions.ts` and now revalidate `/my-style`. `/preview/my-style` shows the style card in demo mode.
- **Words that pointed to Settings for these** now point to My style: the Privacy Policy (both languages, same date), the news card's "pick your niche" line, the connector's `save_my_style` / `get_my_style` descriptions (`greenlightadvs.com/my-style`) and the /claude page.

## 54. G room (2026-12-28, owner-requested)

Live since 2026-12-28 (PR #116); migration 0067 (`g_room`) applied to the live database on the owner's yes. A creator page at `/g-room`, its own menu item under the overview (not inside Content creation, as the owner asked). No AI model is called: every sentence is fixed text filled with the creator's own numbers.

- **Sections, top to bottom (`components/views/GRoomView.tsx`):** G's wake line (`wakeFor`: below / above / within the usual range, quiet for too long, still collecting, or connect) → platform row (grey "Connect" chips link to `/media-kit`) → **"your last video against your usual"** (`ViewsChart`, plain SVG like YouTube Studio's: the latest video's cumulative views by day over a grey band) → G explains the gap (`explainGap`: views vs range, percentage viewed, posting time vs best slot, spacing) → three numbers per connected platform (followers + growth vs the snapshot nearest 30 days ago, typical views, best weekday and 3-hour window in Cairo time) → best and weakest of the last 20 settled uploads → lesson of the week → a link to the news video on the Content Plan (§51) → "did it help?" for the last four lessons.
- **The range (`lib/g-room/core.ts`, pure, tested):** the 25th–75th percentile of the earlier ten videos' cumulative views on the same day since upload, only videos of the same kind (Short / long / live never mixed), at least 4 per day or no range. Uploads under 3 days old are left out of best/worst, best slot and "did it help".
- **Data (0067 `video_daily_views`):** YouTube from YouTube Analytics (`yt-analytics.readonly`, already granted): `dimensions=day,creatorContentType`, `filters=video==ID`, `metrics=views,averageViewPercentage`, first 28 days, ending yesterday Pacific; the newest video and the 10 before it, re-read only when a curve is missing days and is over 12 hours old (`g_room_refresh` 20/h 120/day). TikTok / Twitch: today's view count of each upload in its first 28 days, on a room visit and from the daily cron `/api/cron/g-room-snapshots` (04:41 UTC), so their range fills in after about two weeks. Rows over 60 days old are deleted by that cron; a platform's rows are deleted on disconnect (`purgeVideoCurves`, also in `purgeYouTubeData`).
- **Lessons (`lib/g-room/lessons.ts`, fixed Arabic/English text):** hook, packaging (title + thumbnail), consistency, repeat the winner, engagement, timing. `pickLesson` takes the first the numbers point to that differs from last week's. One a week (`g_room_lessons`, with the reason numbers and the median views at the time). "جربها في الخطة" (`tryLessonInPlan`, `g_room_write`) adds the experiment as an idea on the nearest free Content Plan day, once per lesson. "Did it help" compares the median of the uploads after the lesson (2 settled at least) with that baseline; ±10% is "the same".
- **Privacy:** §4c (both languages), lines in §5, §6a and §9.

## 55. The full public media kit at /p/<slug> (2026-12-28, owner-requested)

Live since 2026-12-28 (PR #119); migration 0070 (`public_media_kit`) applied to the live database on the owner's yes. The page also works without it (the old fields only, in the new design). The owner asked for the creator's public link to look like `/links` (animation, glow, G style) and to be a full media kit with the creator's videos.

- **Design:** `components/public-kit/PublicKitView.tsx` + `public-kit.css` (scoped under `.gl-kit`): `/links`' fixed dark look (aurora, dot grid, rising sparks), the avatar in a turning lime ring with halos, numbers that count up as they scroll into view (`CountUp`, framer-motion `animate`), sections that fade up, cards lit under the pointer, a sticky "Work with me through Green Light" button with a turning edge and light sweep. Reduced motion turns it all off. No print button (removed on the owner's ask, 2026-12-29). Arabic (RTL) or English by the visitor's locale (`public-kit-copy.ts`).
- **Data:** `creator_public_media_kit(slug)` (0070), SECURITY DEFINER, fixed field list, anon may execute: per platform followers (account, else the creator's declared number, labelled), 30-day growth from `media_kit_snapshots` (snapshot 20-45 days old nearest 30), long-video and Shorts median views with their ranges (separately), declared average views only when nothing came from an account (labelled), live viewers, engagement, posts, last sync; YouTube top 6 by views and latest 6 (`media_kit_videos`); verified top countries only when fresh (<30 days, as `creator_directory`); the YouTube channel profile's niche, sub-niches, formats, language and (with audience on) its one-line audience description. Read defensively by `parsePublicKit` (`lib/media-kit/public-kit.ts`). TikTok and Twitch show numbers only: no video list is stored for them.
- **Videos:** YouTube's own thumbnail (`i.ytimg.com/vi/<id>/hqdefault.jpg`) linking to `youtube.com/watch?v=<id>`; no embed (the CSP's `frame-src` allows only Turnstile).
- **Sections and switches:** `public_profile_settings` gains `show_stats`, `show_videos`, `show_audience` (default on, like the others since 0028). `PublicSectionsCard` shows all nine switches on the Media kit page next to the share link (and on Portfolio as before). Saving tolerates 0070 being absent (saves the older six).
- **Bio:** `stripContact` removes phone numbers, emails and messaging links (the platform's `maskSensitiveData` rules) on save (`saveCreatorProfile`) and again on render, so bios saved before §55 are clean too.
- **Work with me:** `/p/<slug>/hire` (route): signed out → `/login?next=/p/<slug>/hire`; a company or admin → `/discover?creator=<id>` to send an offer; anyone else → back to the kit. The page shows no email, phone or account id.
- **Privacy:** "Creator profile" (both languages) describes what the public kit shows and that anyone with the link can open it. `PRIVACY_LAST_UPDATED` unchanged (28 December 2026).
- **Polish (PR after #119):** model-written lists stored as one string are split back (`strList`); video titles show without their hashtags (`cleanVideoTitle`); the page title no longer repeats "Green Light".
- **Numbers only inside Green Light (owner's ask, 2026-12-29; PR after #120, migration 0071 `kit_numbers_inside`, applied to the live database on 2026-12-29 on his yes; live since PR #121):** followers, growth, views, live viewers, engagement, posts, each video's views and likes, the audience's countries and the audience line show only to an active company (`private.is_company()`), an admin or the creator. Everyone else (signed out included) gets the sections closed: blurred placeholder shapes (never real or made-up figures) under a lock, and one panel "The real numbers are inside Green Light" with a sign-in button (`/login?next=/p/<slug>`) for guests, a short line for other signed-in accounts. Two layers: the page runs `lockKit` on the server for any viewer `kitViewer` doesn't let through, so no figure is sent to the browser; 0071 makes `creator_public_media_kit` return `locked: true`, platform + handle only, videos without views, and `has_audience`, so the anon key can't read them either. `full_view` is coalesced to false (a null `auth.uid()` once leaked everything in the local test). The creator sees their numbers with a note that outsiders see them locked. The print / save-as-PDF button and the print stylesheet are gone (owner's ask).
- **Not checked:** the page in a browser (phone or desktop), the RPC against the live database (checked on a local Postgres 16 with stub tables: values, hidden sections, a non-creator slug), the hire redirect for a signed-in company.

## 56. Instagram connects with Unified Login, no Facebook Page (2027-01-01, owner-requested)

- **Problem:** the Instagram connection used plain Facebook Login and found the Instagram account through a Facebook Page (`/me/accounts` → `instagram_business_account`). A professional account with no linked Page came back to `/media-kit?oauth_error=instagram` with no reason and no log line. No Instagram connection had ever succeeded on the live database.
- **Why Unified Login:** Meta's App Dashboard says "API setup with Instagram login is not available for newer apps" for Green Light's app; it offers "API setup with Unified login" instead. There the creator can sign in with their Instagram account itself (or Facebook), no Facebook Page needed; the account must be Creator or Business. Personal accounts have no API.
- **Flow:** `https://www.facebook.com/dialog/oauth` with `client_id` (META_APP_ID), `config_id` (INSTAGRAM_CONFIG_ID), `redirect_uri`, `response_type=code`, `override_default_response_type=true` (as in the login URL Meta generates), `state`, `prompt=login` (always shows the Instagram option). No scope list: the configuration decides the permissions. Code → Business Integration System User access token (GET `graph.facebook.com/v26.0/oauth/access_token` with the Meta app id/secret); lifetime from the configuration ("Never" → no `expires_in`, stored as ten years). Account id: first of `/me/assigned_instagram_accounts?fields=id,username` (with this token `/me` is the system user). Reads unchanged on `graph.facebook.com`: followers/media count, post `views`, captions, `follower_demographics` by country (`instagram_basic`, `instagram_manage_insights`).
  - Pure parts in `lib/oauth/instagram-unified.ts` (tested); network in `lib/oauth/instagram.ts`.
  - Every failed step logs a reason (`instagram_oauth.*`, `oauth_callback.rejected`, `oauth_callback.no_account`) with Meta's own error type/message, never a token or code.
- **"What your audience says" (owner's ask: add comments):** a panel under the Instagram card of the media kit. "Read my comments" reads the comment text under the latest 5 posts that have comments (25 each, `instagram_manage_comments`, `lib/oauth/instagram-comments.ts`), sends it once to the AI (`lib/ai/audience-comments.ts`) and shows a summary, what the audience likes, what it asks for, and the mood. Nothing is stored. Action `summarizeInstagramAudience` (creator-only, rate limit `ai_audience_comments` 5/hour, 15/day). Privacy section 6 (both languages) says so; `PRIVACY_LAST_UPDATED` 1 January 2027, consent version unchanged.
- **Env / Meta setup:** `META_APP_ID/SECRET` (already set) + `INSTAGRAM_CONFIG_ID`: App Dashboard > Instagram API > API setup with Unified login > Create new configuration, with `instagram_basic`, `instagram_manage_insights` and `instagram_manage_comments`, the Instagram account asset, and the "Instagram Login Compatible" label. Redirect URL saved there: `<app URL>/api/oauth/instagram/callback` (live app URL is `https://greenlightadvs.com`, no www). Before App Review (Advanced Access + Live mode) only people with a role on the app / invited Instagram testers can connect.
- **Text:** the Instagram note in the media kit says an Instagram sign-in works and no Facebook Page is needed; the "choose current Pages" hint no longer shows for Instagram (still for Facebook Pages).
- **Set up on 2027-01-01 (owner's ask, done in his Chrome):** `instagram_manage_comments` added to the app's Instagram API permissions; configuration "Green Light Instagram" (General, system-user token, Never, Instagram accounts required, the three permissions; "Instagram Login Compatible", selected with the redirect above); `INSTAGRAM_CONFIG_ID` set in Vercel (Production + Preview).
- **Not checked live:** no real Unified Login call was made from here. Meta's docs leave open whether a creator with no business portfolio gets one made during sign-in.

## 57. Free offer analyzer, subscription for the content tools, 10% fee (5% + 5%), "complete the deal" link (2027-01-02, owner decision)

- **Why:** competitors give offer analysis away, so Green Light earns from deals; the subscription pays for the daily content tools.
- **Free for every approved creator:** the analyzer (pasted offers and offers forwarded to the alias), deal rooms and reply drafts, the media kit and its public page, opportunities, collaborations, wallet ledger, settings. Daily limits without a subscription (`lib/billing/free-tier.ts`): `FREE_MANUAL_ANALYSES_PER_DAY` 10 (rate limit `ai_analyze_offer_free`) and `FREE_EMAIL_OFFERS_PER_DAY` 20 new emailed offers (`inbound_offer_free`, counted only for a new sender that passed the screen; over it the mail is held like the burst limit). Subscribed creators keep the old fair-use ceilings only.
- **Subscription:** unlocks `PAID_TOOL_PATHS` (`/g-room`, `/content-plan`, `/content`, `/my-style`). `requireProfile()` no longer redirects a locked creator; each tool page and its server actions call `requireToolUnlocked(profile, tool)` (redirects to `/subscribe?tool=…`; deletes stay allowed). `loadApiSession()` no longer refuses; `/api/style/voice-sample` checks itself. The Claude connector lets a locked creator connect; content tools refuse one by one (`subscribed()` in `mcp/tools.ts`). The daily idea push skips locked creators. The nav shows a lock on paid links for a locked creator. Price unchanged in code ($7 Arab region / $12 elsewhere, `lib/billing/pricing.ts`).
- **Fee:** `CREATOR_COMMISSION` 5%, `COMPANY_COMMISSION` 5%, `PLATFORM_FEE` 10%, `COMPANY_FEE_BPS`/`CREATOR_FEE_BPS` 500. Same flow as 0062. **Migration 0072** (`fee_five_plus_five`): column defaults 500/500, and negotiating collaborations (not agreed, fee unpaid) move to 500/500; agreed ones keep their rates. Not applied until the owner says so.
- **Complete the deal:** relayed replies from email rooms end with a link `/deal/<token>` (`lib/deals/deal-link.ts`: room id + 60-day expiry, HMAC from the service-role key, nothing stored). The public page shows the creator's name, what was asked and the amount from the offer, why to finish on Green Light and the fee. A signed-in active company with its details filled in, whose email equals the offer's sender (or the same non-webmail domain), presses once and the room becomes its in-app room (compare-and-set on `company_id is null`; 0043's trigger swaps the stored address for the company name). Otherwise the page says why (signed out → sign in / create a company account; other email; pending; taken).
- **Legal text:** Terms §6 (fee 10%, example $500 → $50 / $475, refund "the full platform fee") and §7 (what is free, what the subscription unlocks), both languages; `TERMS_LAST_UPDATED` 2 January 2027; `TERMS_CONSENT_VERSION` 2027-01-02 (every account accepts again). Privacy unchanged. Terms §14 promises 30 days' email notice before a material fee change: the owner decides how to give it.

