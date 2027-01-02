import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";
import {
  CHANGE_NOTICE_DAYS,
  GOVERNING_FORUM,
  GOVERNING_LAW,
  SECURITY_EMAIL,
  operatorIdentity,
  PRIVACY_EMAIL,
  RETENTION,
  SUPPORT_EMAIL,
  TERMS_LAST_UPDATED,
} from "@/lib/constants/legal";
import { COMPANY_COMMISSION, CREATOR_COMMISSION, PLATFORM_FEE } from "@/lib/plans";
import { DISCORD_INVITE_URL } from "@/lib/constants/contact";
import { INTERNATIONAL_PRICE_USD, MENA_PRICE_USD } from "@/lib/billing/pricing";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "The agreement between Green Light and the creators and companies who use it.",
};

export default function TermsPage() {
  return (
    <LegalPage
      lastUpdated={TERMS_LAST_UPDATED}
      title="Terms of Service"
      summary="The agreement between you and Green Light. It covers who may hold an account, how commission works, what happens to a deal, and the one rule that ends an account permanently."
      otherHref="/terms/ar"
    >
      <h2>1. Who these terms are between</h2>
      <p>
        Green Light (the &ldquo;App&rdquo;) is operated by{" "}
        <strong>{operatorIdentity()}</strong> (&ldquo;Green Light&rdquo;,
        &ldquo;we&rdquo;, &ldquo;us&rdquo; and &ldquo;our&rdquo;). In these
        terms, &ldquo;we&rdquo;, &ldquo;us&rdquo; and &ldquo;our&rdquo; always
        mean that company, the operator of the Green Light App and of the
        website greenlightadvs.com.
        These terms form a binding agreement between you and us from the moment
        you first access the service, and apply to everyone who uses it, in
        either of the two roles it supports:
      </p>
      <ul>
        <li>
          <strong>Creators</strong> — people who make content and receive
          sponsorship offers through Green Light.
        </li>
        <li>
          <strong>Companies</strong> — brands and their agencies who make
          sponsorship offers to creators through Green Light.
        </li>
      </ul>
      <p>
        Using the service means you accept these terms. If you are using Green
        Light on behalf of a company, you confirm you are authorised to accept
        them for that company.
      </p>

      <h2>2. How an account is opened</h2>
      <p>
        You can open an account on the Get Started page with your own email
        address and password, or an administrator can open one for you. An
        account you open yourself stays on hold: it can only complete the
        verification steps until our team has reviewed your details and
        documents by hand and approved it. We may decline an account without
        giving reasons.
      </p>
      <p>
        The personal details you submit for verification are locked once you
        submit them. To correct them, contact us. When an administrator opens
        an account for you, we issue a temporary password that you must
        replace the first time you sign in. You are responsible for keeping
        your password confidential and for everything done through your
        account. Tell us at{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> if you believe
        someone else has access to it.
      </p>
      <p>
        You must be at least 18 years old to hold an account. Accounts are
        personal to the holder and may not be shared, sold or transferred.
      </p>

      <h2>3. What Green Light does</h2>
      <p>Green Light is a marketplace and a workspace for sponsorship deals. It:</p>
      <ul>
        <li>
          issues each creator a unique inbound email address, so sponsorship
          offers sent to their ordinary business address can be forwarded in and
          turned into a deal;
        </li>
        <li>
          produces an automated price recommendation and a green / yellow / red
          risk rating for each offer;
        </li>
        <li>
          hosts the negotiation between the two sides in a chat that hides
          personal contact details;
        </li>
        <li>
          tracks a deal through its stages, from new to agreed, and records when
          it is settled.
        </li>
      </ul>
      <p>
        <strong>
          Green Light is not a party to any sponsorship agreement between a
          creator and a company.
        </strong>{" "}
        We introduce the two sides and provide the tools they negotiate with.
        The deal itself — what is delivered, when, and on what terms — is
        between them.
      </p>

      <h2>4. The price recommendation is advice, not a valuation</h2>
      <p>
        Every offer receives an automated recommended price and a risk rating.
        These are produced by software from the data available to it, including
        the creator&apos;s reported audience figures and, where the creator has
        connected a platform analytics account, verified figures from that
        platform.
      </p>
      <p>
        They are an aid to judgement and nothing more. A rating is not a
        guarantee that a sponsor is legitimate, that a deal is safe, or that a
        price is achievable or fair. A green rating does not mean we have vetted
        the sponsor; a red one does not mean the sponsor has done anything
        wrong. You remain responsible for deciding whether to accept a deal.
      </p>
      <p>
        Where the audience data behind a rating is self-reported rather than
        verified through a platform&apos;s own API, a high-value deal is capped
        at yellow and labelled as such. That cap is a feature, not a fault.
      </p>

      <h2>5. Verified and self-reported figures</h2>
      <p>
        Green Light distinguishes between figures that came from a
        platform&apos;s official API and figures a creator entered themselves.
        Anything not verified through an API is labelled self-reported wherever
        it is shown.
      </p>
      <p>
        Verified YouTube figures are retrieved through YouTube API Services. If
        you connect a YouTube account, you agree to be bound by the{" "}
        <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">
          YouTube Terms of Service
        </a>
        , and Google&apos;s use of your data is governed by the{" "}
        <a href="http://www.google.com/policies/privacy" target="_blank" rel="noopener noreferrer">
          Google Privacy Policy
        </a>
        . How Green Light handles that data is set out in section 5 of our{" "}
        <Link href="/privacy">Privacy Policy</Link>.
      </p>
      <p>
        Creators must not enter figures they know to be false. Deliberately
        misstating reach, engagement or audience composition to obtain a better
        price is a breach of these terms and may result in account closure.
      </p>

      <h2>6. Fees and payments</h2>
      <p>
        <strong>Platform service fee.</strong> When a company and a creator
        agree a deal, the company pays Green Light directly, through a payment
        link from a licensed payment gateway (such as Kashier), a platform
        service fee of {PLATFORM_FEE} of the deal value, of which{" "}
        <strong>{COMPANY_COMMISSION}</strong> is the company&apos;s fee and{" "}
        <strong>{CREATOR_COMMISSION}</strong> is the creator&apos;s fee paid by
        the company on the creator&apos;s behalf. The creator authorises the
        company to pay that share to Green Light and deduct it from the deal
        amount, so the company pays the creator the deal value less{" "}
        {CREATOR_COMMISSION}. For example, on a deal of $500 the company pays
        Green Light $50 and pays the creator $475. This fee is Green
        Light&apos;s earned remuneration for its service, not a security,
        deposit or amount held for anyone. The deal is not activated, the brief
        is not sent and the creator has no obligation until it is paid, and
        later rate changes do not apply to a deal already agreed. Every creator
        is on the same Creator Plan, so the rates are the same for every
        account and are also shown on the pricing page inside the product.
        Companies browse and contact creators without a subscription fee.
      </p>
      <p>
        <strong>Direct payment and proof of receipt.</strong> The company pays
        the deal value less the creator&apos;s share of the platform fee
        directly into the creator&apos;s account (bank account, InstaPay or
        mobile wallet in the creator&apos;s name), within the period agreed for
        the deal and before publication.{" "}
        <strong>Green Light does not receive, hold, transfer or guarantee any
        deal funds</strong>; it only records proof of transfer and confirmation
        of receipt in the deal room. After each transfer the company uploads
        proof (receipt, reference number and date); the creator confirms
        receipt, or objects that the amount did not arrive or arrived short,
        within 3 business days. If that period passes with no confirmation or
        objection, the amount is deemed received. A draft the company does not
        approve or comment on within 3 business days counts as approved.
      </p>
      <p>
        <strong>Refund of the platform fee.</strong> If the creator breaches or
        cancels without lawful cause, refuses before work starts, or
        performance becomes impossible by force majeure before work starts,
        Green Light refunds the full platform fee to the company or credits it to a future
        deal, at the company&apos;s choice, within 10 business days of its
        request. If the company cancels after activation without fault of the
        creator, the fee is not refunded.
      </p>
      <p>
        The in-app wallet shows each deal&apos;s payments so both sides can
        follow them; it holds no balance. If deal payments are later collected,
        held and paid out by a payment service provider licensed by the Central
        Bank of Egypt, we will update this clause under section 14 before that
        starts.
      </p>

      <h2>7. The Creator Plan and promotional codes</h2>
      <p>
        There is one plan for creators, the Creator Plan. Without a
        subscription, every approved creator account can use the offer
        analyzer (pasted offers and offers forwarded to its inbound address),
        the deal rooms and negotiation replies, the media kit and its public
        page, and deals with companies, within daily limits that protect the
        platform from abuse. The subscription unlocks the daily content tools:
        the G room and its charts, the content plan, the ideas board and news,
        and My style. Company access is free. Questions about your account and payment
        confirmation are handled by our team over our{" "}
        <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer">
          Discord support server
        </a>
        , not through a checkout in the product.
      </p>
      <p>
        The Creator Plan costs <strong>USD {MENA_PRICE_USD} a month</strong> in
        Egypt and the Arab region and USD {INTERNATIONAL_PRICE_USD} elsewhere.
        A creator who applies through the free-month offer shown on our
        website gets the first month free: it starts when the account is
        approved, applies once per account, and only to accounts opened
        through that offer. We may change or end the offer at any time; that
        does not affect a free month already started. Prices are in US dollars; you pay in your
        own currency and the conversion is made at the time of payment. The content tools stay
        locked until the subscription is activated; the free features above do not need it. See the{" "}
        <Link href="/plans">plans page</Link>.
      </p>
      <p>
        <strong>Cancellation and refunds.</strong> You may stop your
        subscription from renewing at any time; it then ends at the close of the
        month you paid for. If you are a consumer, you may withdraw within 14
        days of activation and we will refund you within 7 days, unless you have
        already used the paid features in full during that period (Articles 40
        and 41 of Consumer Protection Law No. 181 of 2018). Apart from that, a
        month already started is not refunded, except as set out in section 14.
        The price shown includes any applicable taxes.
      </p>
      <p>
        Promotional codes are no longer issued or redeemed. Codes issued before
        the Creator Plan referred to plans that no longer exist and give no
        additional access.
      </p>

      <h2>8. Keeping contact details on the platform</h2>
      <p>
        This is the rule that matters most, and the one we enforce most
        strictly.
      </p>
      <p>
        A creator&apos;s real email address and phone number are never shown to
        a company. Messages sent through Green Light pass through a filter that
        removes email addresses, phone numbers and links to external messaging
        services before the message is stored. When a creator replies, the reply
        reaches the company as an email from Green Light&apos;s own sending
        address.
      </p>
      <p>
        <strong>
          Deliberately exchanging direct contact details, or moving a deal off
          Green Light to avoid commission, is a serious breach.
        </strong>{" "}
        When the filter flags an attempt, the attempt is recorded — including
        which rule matched and a redacted extract of the message — and an
        administrator reviews the record before any action and tells you what
        was found; you have 5 business days to respond. If the breach is
        confirmed, we may close the account permanently. Deals already funded
        are completed or refunded under section 6, and any available balance is
        paid out after deducting the commission that would have been due on the
        diverted deal.
      </p>
      <p>
        If you believe your account was closed in error, you may appeal through
        the support channel and an administrator will review the record.
      </p>

      <h2>9. Acceptable use</h2>
      <p>You must not:</p>
      <ul>
        <li>
          impersonate another person, creator, brand or agency, or misrepresent
          your authority to act for one;
        </li>
        <li>
          use Green Light to send spam, to harass anyone, or to promote content
          that is unlawful where it will be published;
        </li>
        <li>
          attempt to access another account, another party&apos;s deals, or any
          part of the system you have not been given access to;
        </li>
        <li>
          probe, scan, overload or automate against the service, including
          scripted use of the automated analysis features, which are rate
          limited;
        </li>
        <li>
          scrape or bulk-collect creator profiles, or reuse them to build a
          competing directory.
        </li>
      </ul>

      <h2>10. Your content</h2>
      <p>
        You keep ownership of everything you put into Green Light — your
        profile, your figures, your messages. You grant us the limited
        permission needed to operate the service: to store that content, show it
        to the other party in a deal, process it to produce a price
        recommendation and risk rating, and display the parts of your profile
        you have chosen to make public.
      </p>
      <p>
        A creator&apos;s shareable profile page is public by design: anyone with
        the link can view it, and it may be indexed by search engines. It shows
        your name, picture, biography, country, language, connected platforms,
        listed social handles and starting rate. It never shows your email
        address or your inbound Green Light address.
      </p>

      <p>
        <strong>Content Plan feature.</strong> The Content Plan feature&apos;s AI tools write
        suggestions for titles, ideas, scripts and thumbnail descriptions. They
        are suggestions only: they may be inaccurate, repetitive or similar to
        suggestions given to others, and we do not promise that they are
        original, that they will perform well or that they comply with a
        platform&apos;s rules or someone else&apos;s rights. You decide what to
        use and you are responsible for what you publish. We limit AI use per
        creator and per day and may pause it, without affecting your ability to
        write and save plan items yourself. See section 4a of the Privacy
        Policy for what is sent to the AI service.
      </p>

      <h2>11. Availability</h2>
      <p>
        Green Light is provided as it is, to the extent the law allows. We do not promise it will be
        uninterrupted or error-free, and several features depend on third-party
        services — email delivery, platform APIs, the automated analysis engine
        — that can be unavailable or change without notice. Where one of those
        is unavailable, the affected feature degrades and the rest of the
        product continues to work.
      </p>
      <p>
        We may change, suspend or withdraw features. Where a change materially
        reduces what the Creator Plan provides, we will tell you.
      </p>

      <h2>12. Suspension and closure</h2>
      <p>
        You may ask us to close your account at any time through the support
        channel. We may suspend or close an account that breaches these terms,
        and we will close permanently for the contact-exchange breach described
        in section 8.
      </p>
      <p>
        After closure we keep deal and message records for{" "}
        {RETENTION.dealsAndMessagesMonths} months and violation records for{" "}
        {RETENTION.violationLogsMonths} months, then delete them. The{" "}
        <Link href="/privacy">Privacy Policy</Link> explains why and what
        happens to everything else.
      </p>

      <h2>13. Liability</h2>
      <p>
        Nothing in these terms excludes or limits our liability for our fraud or
        gross fault, for liability in tort that Egyptian law does not allow to
        be excluded, or for any right a consumer has under Consumer Protection
        Law No. 181 of 2018.
      </p>
      <p>Subject to that, Green Light is not liable for:</p>
      <ul>
        <li>
          the conduct of any creator or company, or the performance of any deal
          agreed through the service;
        </li>
        <li>
          a decision you took on the basis of an automated price recommendation
          or risk rating;
        </li>
        <li>
          loss of profit, loss of opportunity, or loss of data, to the extent
          the law allows us to exclude it.
        </li>
      </ul>
      <p>
        Subject only to the first paragraph of this clause, our total aggregate
        liability to you arising out of or in connection with the service is
        limited to the greater of (a) the commission and subscription fees you
        paid us in the twelve months before the event giving rise to the claim
        and (b) USD 100. This cap does not apply to any amount we hold or are
        instructed to pay on your behalf.
      </p>
      <p>
        The exclusions and the cap in this clause are an agreed allocation of
        risk that is reflected in the fees. If mandatory law in your
        jurisdiction does not permit an exclusion or limitation set out above,
        that exclusion or limitation does not apply to you and the remainder of
        this clause stands.
      </p>
      <p>
        <strong>Indemnity.</strong> Each party will compensate the other for
        losses caused by its own breach of these terms or of the law, including,
        for you, unlawful content you submit and breach of
        advertising-disclosure or tax obligations, to the extent that party is
        at fault.
      </p>

      <h2>14. Changes to these terms</h2>
      <p>
        We may update these terms — to reflect a change in the service, in the
        law, or in how commission or verification works. The date at the top of
        this page always shows the current revision.
      </p>
      <p>
        Where a change materially affects your rights or obligations, we will
        give account holders at least{" "}
        <strong>{CHANGE_NOTICE_DAYS} days&apos; notice</strong> by email before
        it takes effect. If you do not accept the change, you may close your
        account before the effective date at no cost, and we will refund the
        unused portion of any subscription you have paid for. Continuing to use
        Green Light after the effective date means you accept the updated terms.
      </p>
      <p>
        Every change that materially affects your rights or obligations,
        including any change to the fees in clause 6, is given the full notice
        described above.
      </p>
      <p>
        A change never applies retroactively to a deal already agreed, or to a
        commission already earned, under the previous version. That includes
        a change to the fees in clause 6.
      </p>

      <h2>15. Governing law and disputes</h2>
      <p>
        These terms, and any non-contractual obligation arising out of or in
        connection with them, are governed by <strong>{GOVERNING_LAW}</strong>,
        without regard to its conflict-of-laws rules.
      </p>
      <p>
        <strong>Talk to us first.</strong> Before commencing proceedings, send a
        written notice of the dispute to{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> setting out what
        happened and what you want. We will respond within 30 days and attempt
        in good faith to resolve it. This step does not bar urgent injunctive
        relief, and it does not extend any limitation period.
      </p>
      <p>
        If it is not resolved, the dispute is subject to the exclusive
        jurisdiction of <strong>{GOVERNING_FORUM}</strong>.
      </p>
      <p>
        <strong>Nothing here removes rights you cannot waive.</strong> If you
        are a consumer, you keep the protection of the mandatory provisions of
        the law of your habitual residence — including, in Egypt, Consumer
        Protection Law No. 181 of 2018 — and you may bring proceedings in the
        courts of that country where that law gives you the right to do so.
        Nothing in this clause limits any statutory right of a data subject to
        lodge a complaint with a supervisory authority.
      </p>

      <h2>16. Electronic contracting and notices</h2>
      <p>
        By ticking the acceptance box you express your consent to these terms,
        and a contract is formed electronically. Our electronic records of that
        acceptance and of actions taken through your account (with their date,
        time and account) may be used as evidence, in accordance with Law No. 15
        of 2004 on Electronic Signature and the Law of Evidence.
      </p>
      <p>
        We give notice to the email address on your account, or by a notice
        inside the service. You give notice to{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. Notice is
        effective when sent, unless it bounces.
      </p>

      <h2>17. General</h2>
      <p>
        <strong>Entire agreement.</strong> These terms and the{" "}
        <Link href="/privacy">Privacy Policy</Link> are the whole agreement
        between us about the service, and replace anything said before. Nothing
        in this clause limits liability for fraud or fraudulent
        misrepresentation.
      </p>
      <p>
        <strong>Severability.</strong> If a provision is held invalid or
        unenforceable, it is modified to the minimum extent needed to make it
        enforceable, or severed if it cannot be. The rest stands.
      </p>
      <p>
        <strong>No waiver.</strong> Not enforcing a provision on one occasion is
        not a waiver of it, and does not prevent us enforcing it later.
      </p>
      <p>
        <strong>Assignment.</strong> You may not assign or transfer your rights
        under these terms without our written consent. We may assign them to a
        successor in connection with a merger, acquisition or sale of assets, on
        notice to you; your rights under these terms are unaffected.
      </p>
      <p>
        <strong>Force majeure.</strong> Neither party is liable for a failure to
        perform caused by an event beyond its reasonable control — including
        outage or withdrawal of a third-party platform, network or payment rail
        the service depends on — for as long as that event continues. This does
        not excuse an obligation to pay money already owed.
      </p>
      <p>
        <strong>No agency.</strong> We are not your agent, employer, partner or
        manager, and we are not a party to any sponsorship agreement you reach
        through the service. You are responsible for your own tax, social
        insurance and regulatory obligations, including advertising-disclosure
        rules in every market you publish to.
      </p>
      <p>
        <strong>Language.</strong> These terms are issued in Arabic and
        English. For users who live in Egypt, or who are consumers under
        Egyptian law, the Arabic text governs; for all other users the English
        text governs. The Arabic text is at{" "}
        <Link href="/terms/ar">greenlightadvs.com/terms/ar</Link>.
      </p>
      <p>
        <strong>Survival.</strong> Clauses 6, 8, 10, 13, 15, 16 and 17 survive
        termination of your account.
      </p>

      <h2>18. Verification and compliance</h2>
      <p>
        We may ask you for identity or business documents before approving your
        account, before a withdrawal, or at any time the law or our payment
        provider requires it. We may delay a payout, hold a balance or close an
        account where we reasonably suspect fraud, money laundering, sanctions
        breaches or misuse of the wallet, and we may report it to the competent
        authorities as the law requires. We will tell you of the hold unless the
        law forbids it.
      </p>

      <h2>19. Companies&apos; obligations</h2>
      <p>
        A company confirms that the products, services and claims it asks a
        creator to promote are lawful in every market where the content will be
        published, that its claims are true and can be substantiated, and that
        it holds any licence or approval its product requires. The company is
        responsible for the accuracy of the brief it gives the creator.
      </p>

      <h2>20. Third-party platforms</h2>
      <p>
        When you connect a TikTok, Twitch, Kick, Instagram or Facebook account,
        you remain bound by that platform&apos;s own terms and privacy policy,
        and you may revoke Green Light&apos;s access at any time in that
        platform&apos;s settings.
      </p>

      <h2>21. Our rights</h2>
      <p>
        The Green Light name, logo, software, price models and the design of the
        service belong to Green Light Catalyst. We grant you a personal,
        non-transferable licence to use the service under these terms; you may
        not copy, resell or reverse-engineer it.
      </p>

      <h2>22. Taxes and invoices</h2>
      <p>
        Our fees and the Creator Plan price are subject to value added tax where
        the law requires it. We issue an electronic invoice or receipt for our
        fees only. The deal amount is paid by the company to the creator and is
        not Green Light&apos;s revenue; each party is responsible for invoicing
        and declaring it.
      </p>

      <h2>23. Confidentiality</h2>
      <p>
        Each party will keep the terms of a deal and the content of the deal
        room confidential, except where disclosure is needed to perform the
        deal, is required by law, or the other party agrees.
      </p>

      <h2>24. Contact</h2>
      <p>
        General questions:{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>, or our{" "}
        <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer">
          Discord support server
        </a>
        .
      </p>
      <p>
        Anything concerning your personal data:{" "}
        <a href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</a> — see the{" "}
        <Link href="/privacy">Privacy Policy</Link>.
      </p>
      <p>
        Security vulnerabilities:{" "}
        <a href={`mailto:${SECURITY_EMAIL}`}>{SECURITY_EMAIL}</a>. We will not
        pursue or support a legal claim against anyone who reports a
        vulnerability to that address in good faith, who does not access or
        modify data beyond what is needed to demonstrate it, and who gives us a
        reasonable opportunity to fix it before disclosing it.
      </p>
    </LegalPage>
  );
}
