import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";
import {
  DSR_RESPONSE_WORKING_DAYS,
  SECURITY_EMAIL,
  operatorIdentity,
  PRIVACY_EMAIL,
  PRIVACY_LAST_UPDATED,
  RETENTION,
} from "@/lib/constants/legal";
import { DISCORD_INVITE_URL } from "@/lib/constants/contact";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "What data Green Light collects, why, who it is shared with, how long it is kept, and how to have it deleted.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      lastUpdated={PRIVACY_LAST_UPDATED}
      summary="What we collect, why we collect it, who processes it on our behalf, how long we keep it, and how to get it deleted. Written to describe what the software actually does rather than to reserve every right we could."
      otherHref="/privacy/ar"
    >
      <h2>1. Who is responsible for your data</h2>
      <p>
        <strong>{operatorIdentity()}</strong> (&ldquo;Green Light&rdquo;,
        &ldquo;we&rdquo;, &ldquo;us&rdquo; and &ldquo;our&rdquo;) operates the
        Green Light App and the website greenlightadvs.com, and is the
        controller of the personal data described in this policy. In this
        policy, &ldquo;we&rdquo;, &ldquo;us&rdquo; and &ldquo;our&rdquo; always
        mean that company. Controller
        means we decide what personal data is collected, why, and how long it
        is kept, and we are accountable for those decisions.
      </p>
      <p>
        This policy is issued under, and is to be read consistently with:
      </p>
      <ul>
        <li>
          Egyptian Law No. 151 of 2020 on the Protection of Personal Data and
          its Executive Regulations (the <strong>PDPL</strong>), which governs
          our processing as an operator established in the Arab Republic of
          Egypt;
        </li>
        <li>
          Regulation (EU) 2016/679 (the <strong>GDPR</strong>) and the UK GDPR,
          to the extent we offer the service to data subjects in the European
          Economic Area or the United Kingdom;
        </li>
        <li>
          the California Consumer Privacy Act as amended by the California
          Privacy Rights Act (the <strong>CCPA</strong>), to the extent it
          applies to California residents.
        </li>
      </ul>
      <p>
        For anything concerning your personal data — a copy of it, a correction,
        deletion, restriction, objection, portability, or a complaint — write to{" "}
        <a href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</a>. That address
        reaches a person, not a queue. We acknowledge without undue delay and
        respond substantively within {DSR_RESPONSE_WORKING_DAYS} working days.
        Where a request is complex we may extend that period once, by no more
        than a further {DSR_RESPONSE_WORKING_DAYS} working days, and we will
        tell you why within the original period.
      </p>
      <p>
        We do not charge for exercising these rights. We will not refuse,
        degrade, delay or price the service differently because you exercised
        them.
      </p>

      <h2>2. What we collect</h2>

      <h3>Account details</h3>
      <p>
        Your name, email address, role (creator or company), region, plan, and
        the date the account was created. Passwords are stored only as
        cryptographic hashes by our authentication provider; we never see or
        store the password itself. If an account is closed for a breach of the
        terms, we record that fact and the reason.
      </p>

      <h3>Creator profile</h3>
      <p>
        A biography, profile picture link, country, primary language, starting
        rate, social media handles, and a URL slug for your public profile. All
        of it is optional and all of it is entered by you.
      </p>
      <p>
        Your public media kit (greenlightadvs.com/p/your-link) can be opened by
        anyone who has the link, without signing in. Besides your name and
        picture, it shows only the sections you leave switched on, on the Media
        kit page: your bio (with any phone number or email address removed
        automatically), country and language, social handles, starting price,
        public portfolio items, and, from the accounts you connected, each
        platform&apos;s followers and their growth over 30 days, typical views of
        long videos and of Shorts, live viewers, engagement rate and number of
        posts; your most-watched and latest YouTube videos (title, views, date
        and YouTube&apos;s own thumbnail, linking to YouTube); your audience&apos;s
        top countries when they come from YouTube&apos;s own analytics; and the
        niche, formats and language G worked out from your channel. The
        numbers (followers, growth, views, live viewers, engagement, posts,
        each video&apos;s views and your audience&apos;s countries) are shown
        only to active company accounts signed in to Green Light, to our
        admins and to you; anyone else sees those sections locked, and the
        numbers are not sent to their browser. It never shows your email
        address, phone number, detailed rates, deals or verification
        documents. Companies reach you through Green Light.
      </p>

      <h3>Audience figures</h3>
      <p>
        For each platform a creator connects: the platform, the channel handle,
        average views, average concurrent viewers, engagement rate, content
        category and language, content tags, and audience geography. Audience
        geography is stored in two separate fields — one for figures you entered
        yourself, one for figures retrieved from a platform&apos;s own analytics
        API — and the product always shows which of the two it is displaying.
      </p>

      <h3>Deals and messages</h3>
      <p>
        The sponsor&apos;s email address, the deal&apos;s status, the amount
        offered, our recommended price and risk rating, the deliverable type,
        the countries the sponsor wants to reach, and every message exchanged in
        the deal room.
      </p>
      <p>
        Messages are filtered before they are stored. Email addresses, phone
        numbers and links to external messaging services are replaced with a
        placeholder <em>server-side, before the message reaches our database</em>
        . The unfiltered text is never written to storage.
      </p>

      <h3>Records of attempts to exchange contact details</h3>
      <p>
        When that filter is triggered we record which rule matched, a redacted
        extract of the message, and the account and deal it relates to, so that
        an administrator can review it. The extract stores the already-filtered
        text, not the original.
      </p>

      <h3>Forwarded email</h3>
      <p>
        Creators are given an inbound Green Light address and may set up
        forwarding from their ordinary business address to it. When a message
        arrives we record the provider&apos;s message identifier, the address it
        was sent to, the sender&apos;s address and whether processing succeeded,
        and we turn the message into a deal.
      </p>
      <p>
        This means we process personal data belonging to the sender — a person
        at a sponsoring company who is not a Green Light user. We process it to
        deliver the service the creator asked for, we apply the same contact
        filter to it, and a sender may write to{" "}
        <a href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</a> to ask what we
        hold about them. Green Light does not connect to your mailbox, does not
        ask for access to your email account, and can only ever see messages
        that were forwarded to the address we issued.
      </p>

      <h3>Sponsor domain checks</h3>
      <p>
        To help creators judge an unfamiliar sponsor, we look up public
        registration information for the sender&apos;s email domain and check
        links in the message against a malicious-URL database. The result — the
        domain, its registration record, whether anything was flagged, and a
        trust score — is stored with the deal.
      </p>

      <h3>Notifications</h3>
      <p>
        If you opt in, a WhatsApp phone number, used only to tell you a new deal
        has arrived. Turning the option off stops the messages; deleting the
        number removes it.
      </p>

      <h3>Identity and business verification</h3>
      <p>
        Before an account is created, our team reviews: for companies, the
        commercial register extract, the tax card and, for representatives, an
        authorisation letter. A person reviews them by hand; we run no face
        matching and no biometric processing. The files are kept in a private
        storage bucket that only named reviewers can open, every view is
        logged, and they are deleted 12 months after the decision on the
        application.
      </p>
      <p>
        Creators and company representatives also take, with the device
        camera, a photo of the front and back of an identity card or passport
        and a selfie. We ask for them to confirm the person is who they say
        they are: it is required to take deals with companies, and it gives the
        Verified badge. We ask for your separate consent on that step before
        the camera opens. Only named reviewers can open these images, in the
        same private storage. They are deleted as soon as the review is
        decided, approved or rejected, and we keep only the result (verified or
        not, and the date). We run no face matching and no biometric
        processing on them.
      </p>

      <h3>Deal payments</h3>
      <p>
        Green Light does not receive or hold deal money. For each deal, the
        creator writes where the company should pay them (for example an
        InstaPay address, a mobile wallet number or a bank account in their
        name), and only the company of that deal can see it. The company
        records the proof of its transfer (amount, reference number, date and,
        if it chooses, a link to the receipt), and the creator confirms receipt
        or reports a problem. These records are kept with the deal. The
        platform fee is paid to Green Light through a licensed payment gateway,
        which processes the card or wallet details; we do not see them.
      </p>

      <h3>Support</h3>
      <p>
        What you tell us on our Discord server or by WhatsApp, and the phone
        number you use there.
      </p>

      <h3>Technical records</h3>
      <p>
        Counters recording how many times an account has used the automated
        analysis features, to enforce the limits in our terms. Standard server
        logs held by our hosting provider. Green Light sets no advertising
        cookies and runs no third-party analytics or tracking scripts. The only
        data stored in your browser is your session, your theme and your
        language preference.
      </p>

      <h2>3. Why we use it, and on what legal basis</h2>
      <ul>
        <li>
          <strong>To provide the service</strong> — running your account,
          delivering offers, hosting negotiations, producing recommendations,
          tracking deals and charging commission. Basis: performance of our
          contract with you.
        </li>
        <li>
          <strong>To protect the platform and its commission</strong> —
          filtering contact details from messages, recording attempts to bypass
          that filter, checking sponsor domains, and limiting automated use.
          Basis: our legitimate interests in preventing fraud and abuse and in
          operating a viable service.
        </li>
        <li>
          <strong>To retrieve verified audience figures</strong> from YouTube or
          Instagram. Basis: your consent, given when you connect the account and
          withdrawable at any time.
        </li>
        <li>
          <strong>To send WhatsApp notifications.</strong> Basis: your consent,
          withdrawable in settings.
        </li>
        <li>
          <strong>To meet legal and accounting obligations.</strong> Basis: legal
          obligation.
        </li>
      </ul>
      <p>
        Under Article 6 of Law 151/2020, these correspond to: performance of our
        contract with you (Art. 6(2)); our legitimate rights and obligations,
        where they do not override your fundamental rights (Art. 6(4)); your
        consent (Art. 6(1)); and legal obligation (Art. 6(3)). When we process
        the details of a sponsor&apos;s employee from a forwarded email, we rely
        on our legitimate interest in delivering the service the creator
        requested (Art. 6(4)).
      </p>

      <h2>4. Automated analysis of offer text</h2>
      <p>
        The text of an offer, and the most recent message in a deal room when
        you ask for a suggested reply, are sent to a third-party AI service to
        produce a price recommendation, a risk rating, or a draft reply.
      </p>
      <p>
        We instruct that this content is used for that evaluation only. We do
        not sell it, do not use it to train models, and do not send it anywhere
        else. Under our agreement with Groq, and with its Zero Data Retention
        setting turned on, Groq does not retain the content it is sent, so it keeps no
        copy for its own monitoring either: the content exists there only while
        the result is produced.
      </p>
      <p>
        These recommendations do not produce a legal or similarly significant
        decision about you. Nothing is automatically accepted, rejected or
        priced on your behalf: a recommendation is shown to a person, who
        decides.
      </p>

      <h2>4a. Content Plan</h2>
      <p>
        The Content Plan is a private workspace for creators. A plan item (a
        date, a title, an idea, an opening hook, scenes, a script, a written
        thumbnail description and a status) is your own working document. We
        store it for you, it is shown only to you, and it is never shown to
        companies or other creators.
      </p>
      <p>
        When you press an AI button there (&ldquo;Generate plan with AI&rdquo;,
        &ldquo;Fill everything with AI&rdquo; or a regenerate button), we send
        the following to our AI provider, the same provider and settings
        described in section 4: a profile of your channel that we derived from
        your connected YouTube channel (its niche, language, title style,
        formats, typical length, audience and, where we could infer it from
        titles and statistics, thumbnail style); the titles and view counts of
        some of your recent and best-performing public videos; the titles and
        ideas you have already planned or been sent, so they are not repeated;
        the text of the item you are working on, with phone numbers, email
        addresses and links hidden first; and a few public news headlines about
        your niche. We do not send your name, email address, account identifier
        or any private message. The AI writes text only. It does not look at
        your thumbnails or videos, and we do not generate images.
      </p>
      <p>
        News comes from a daily search that our server runs once for each
        niche or game that creators follow, with no information about any
        person: official feeds (the YouTube Official Blog and game developers&apos;
        announcements on Steam) and The GDELT Project (gdeltproject.org), a
        free public index of world news. We store only the headline, its link,
        the publisher&apos;s web address, the link to the article&apos;s own
        share picture and the date, for up to 60 days. Which
        niches you get news for is detected from your profile and connected
        YouTube channel, and you can change them on the My style page. A plan item that
        used a headline stores that headline&apos;s title and publisher, not a
        link.
      </p>
      <p>
        Once a day the Content Plan can also offer you &ldquo;a video from
        today&apos;s news&rdquo;: our AI provider receives the same channel
        information described above and up to six headlines from your niches,
        each with the short description its publisher gives it, picks one and
        writes a two-line summary of it, a title, idea, opening and script. To
        get each description and picture, our server reads the top of each
        article&apos;s public page, with no information about you. The card
        shows the article&apos;s own picture, which your browser loads from the
        publisher&apos;s site like any picture on the web (it sees your IP
        address, not which page you came from). We keep the
        suggestion, the headline it came from and your answer (added to your
        plan or not interested), so a headline you turned down is never offered
        again. It is deleted when you close your account.
      </p>
      <p>
        AI suggestions can be wrong, repetitive or similar to what others
        receive, and are suggestions only. Nothing is published or sent for you.
        To protect the service we limit AI use to 3 month plans and 30 section
        generations per creator per day and may pause AI features for everyone
        when a daily total is reached; saving and editing by hand are not
        affected.
      </p>

      <h2>4b. Claude connector</h2>
      <p>
        You can choose to add Green Light to Claude, an AI assistant made by
        Anthropic, as a &ldquo;connector&rdquo; (see{" "}
        <Link href="/claude">greenlightadvs.com/claude</Link>). Nothing is
        shared with Claude unless you add the connector, sign in to Green Light
        and press Allow. You can disconnect at any time in Settings on Green
        Light, or by removing the connector in Claude.
      </p>
      <p>
        <strong>What Claude can read.</strong> The connector covers only your
        own account and, apart from your content style and your Content Plan
        below, only reads. When you ask Claude something and it uses
        a Green Light tool, we send Claude the answer to that request: your deal
        rooms (the other party, status, amounts, our recommendation and the
        latest messages, with phone numbers, email addresses and links already
        hidden), a draft reply with the figures it states, the titles, dates and public counts of your recent
        uploads on the platforms you connected, the channel profile described in
        section 4a, and the items in your Content Plan. We never send your
        password, your payment or verification documents, your email forwarding
        address, other people&apos;s accounts, or the verified country
        percentages we receive from YouTube Analytics (Claude is told only
        whether your audience is verified). Offer analysis and fair prices are
        not done through the connector: Claude gives you a link to the Analyzer
        and your Media Kit on Green Light, and receives none of the factors
        behind a price or a risk rating. Claude cannot send messages, accept
        deals, pay or change your deals on Green Light through the connector.
      </p>
      <p>
        <strong>Your content style.</strong> You can keep a short description
        of how you make content: tone, audience, language and dialect, kinds of
        content, topics, things you never do, posting times, title style,
        recurring bits, which sponsors fit you and other style notes. You write
        it yourself on the My style page, or Claude writes it for you through the
        connector when you ask it to save your style. Green Light&apos;s own AI
        (the Content Plan, the daily idea and reply drafts in your deal rooms)
        then uses it next to your channel data, and the connector can send it
        back to Claude when you ask. It is for content and style only: anything
        that reads as health, money, family or private life, or beliefs is left
        out before it is stored, and contact details are hidden. You can see,
        edit or delete it on the My style page at any time. Only you and Green Light&apos;s
        systems see it; it is never shown to companies.
      </p>
      <p>
        <strong>Your voice in videos.</strong> On the My style page you can choose 3 to 5
        of your own videos so the AI learns how you talk. Only after you tick
        the consent box, your browser takes the first 90 seconds of sound from
        each video on your device; the video itself is never uploaded. That
        sound is sent to <strong>Groq</strong> to be turned into text and is not
        stored by us. We keep the text (with phone numbers, email addresses and
        links hidden) and what the AI learnt from it: how you open, the lines
        and words you use, your dialect, pace, humour, recurring segments, how
        you end, and three of your openings word for word as examples. The
        Content Plan, the daily idea and G&apos;s other scripts use them so the
        writing sounds like you, and a draft that does not is not shown. Lines
        about health, money, family or private life, or beliefs are left out of
        what is learnt. You can see, edit or delete all of it on the My style page at
        any time; it is deleted when you close your account, and it is never
        shown to companies.
      </p>
      <p>
        <strong>Your Content Plan.</strong> When you ask, Claude can add video
        ideas to your Content Plan on Green Light, or edit one you already have
        (its title, idea, hook, scenes, script, thumbnail brief, status or day),
        including one you name by its day. What it writes is saved like an item
        you write yourself, with contact details hidden, and you can edit or
        delete it on the Content Plan page. Claude can delete an item only when
        you ask it to delete that item and confirm, one item at a time; a
        deleted item cannot be restored.
      </p>
      <p>
        <strong>Who handles it.</strong> Anthropic is not our service provider
        for this. What Claude receives is handled by Anthropic as part of your
        own use of Claude, under your agreement with Anthropic and its privacy
        policy, including how long it keeps your conversations and whether they
        are used to improve its models. Please read those before you connect. We
        do not receive your Claude conversations; we see only the tool requests
        Claude sends us.
      </p>
      <p>
        <strong>What we keep.</strong> For each connection we keep a record of
        the sign-in: which Claude app you allowed, when, and when it was last
        used, plus a one-way fingerprint (hash) of the sign-in code and of the
        current refresh token. Access tokens last one hour and are not stored.
        We do not store what the tools return or what Claude asks, and our logs
        record the name of a failed tool at most.
      </p>

      <h2>4c. G room</h2>
      <p>
        The G room shows how your latest video is doing against your usual
        videos, explains the difference with numbers, and picks one lesson a
        week. It uses only numbers from the platforms you connected: for
        YouTube, how many views each of your recent videos had on each of its
        first 28 days and the average percentage viewed, read from YouTube
        Analytics (section 5); for TikTok and Twitch, a daily reading of your
        recent videos&apos; view counts (section 6a). No AI model is used in the
        G room: the sentences are fixed text filled with your numbers.
      </p>
      <p>
        We keep these per-day numbers for at most 60 days, and the lessons G
        picked for you (which lesson, the numbers behind it, your typical views
        at the time, and whether you added it to your Content Plan). They are
        visible only to you, never to companies. Disconnecting a platform deletes
        its numbers at once; closing your account deletes all of it.
      </p>

      <h2>5. Google user data and YouTube API Services</h2>
      <p>
        Green Light uses <strong>YouTube API Services</strong>. If you connect
        a YouTube account, we ask Google for two read-only permissions:
      </p>
      <ul>
        <li>
          <strong>View your YouTube account</strong> (
          <code>youtube.readonly</code>) — used to identify which channel you
          connected and to request its analytics;
        </li>
        <li>
          <strong>View YouTube Analytics reports for your channel</strong> (
          <code>yt-analytics.readonly</code>) — used to retrieve the share of
          your channel&apos;s views by country over the last 90 days, and, for
          the G room (section 4c), the daily views and average percentage viewed
          of your recent videos over their first 28 days.
        </li>
      </ul>
      <p>
        From these we store your channel ID, the access and refresh tokens
        Google issues, the permissions you granted, and the resulting country
        percentages, shown in your media kit as verified audience geography
        and used to calculate price and risk recommendations for offers sent to
        you. Separately, we read your channel&apos;s public statistics
        (subscribers, views, recent videos) to populate your media kit. We
        never post, upload, comment or change anything on your channel, and we
        do not request access to your Gmail or any other Google data.
      </p>
      <p>
        Your verified country percentages are shown to companies browsing
        creators as a &quot;verified&quot; badge and audience breakdown, and are
        processed by our AI price-evaluation provider only to calculate a
        recommendation (see section 7). They are not shared with anyone else,
        including Claude through the connector (section 4b). If you connect
        Green Light to Claude, the titles, dates and public counts of your
        recent YouTube videos, and the channel profile built from them, are sent
        to Claude only when you ask it to use a Green Light tool.
      </p>
      <p>
        Data from YouTube is kept only while it is current: verified audience
        data, and the public subscriber, view and video counts we sync, are
        deleted once they have not been refreshed from YouTube for 30 days (a
        daily job removes them before that point, and verified data stops being
        used as verified as soon as it is 30 days old).
      </p>
      <p>
        Green Light&apos;s use of information received from Google APIs adheres
        to the{" "}
        <a
          href="https://developers.google.com/terms/api-services-user-data-policy"
          target="_blank"
          rel="noopener noreferrer"
        >
          Google API Services User Data Policy
        </a>
        , including the Limited Use requirements. Specifically:
      </p>
      <ul>
        <li>
          we use Google user data only to provide and improve the
          audience-verification feature you connected it for;
        </li>
        <li>
          we do not transfer it to others except as needed to provide that
          feature, for security purposes, or to comply with applicable law;
        </li>
        <li>we do not use it for advertising;</li>
        <li>
          we do not allow humans to read it, except with your explicit consent
          for a specific support request, where it is necessary for security, or
          where the law requires it;
        </li>
        <li>we do not sell it, and we do not use it to train general-purpose AI models.</li>
      </ul>
      <p>
        By connecting YouTube you also agree to be bound by the{" "}
        <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">
          YouTube Terms of Service
        </a>
        . Google&apos;s handling of your data is described in the{" "}
        <a href="http://www.google.com/policies/privacy" target="_blank" rel="noopener noreferrer">
          Google Privacy Policy
        </a>
        .
      </p>
      <p>
        <strong>Deleting your YouTube data.</strong> All YouTube API data we
        store about you — the tokens, your channel ID, the verified country
        percentages and the synced channel statistics — is deleted, everywhere
        we or our service providers hold it, including backups:
      </p>
      <ul>
        <li>
          <strong>within 7 calendar days</strong> when you disconnect YouTube in
          Green Light (your live data is deleted the moment you disconnect;
          backups follow within 7 days), when you close your account, or when you
          ask us to delete your data;
        </li>
        <li>
          <strong>within 30 calendar days</strong> when you revoke Green
          Light&apos;s access from the{" "}
          <a
            href="https://security.google.com/settings/security/permissions"
            target="_blank"
            rel="noopener noreferrer"
          >
            Google security settings page
          </a>{" "}
          (a daily job checks every stored authorization with Google and deletes
          the data as soon as Google reports it revoked).
        </li>
      </ul>
      <p>
        YouTube API data is always <strong>deleted, never anonymised and
        kept</strong>. It is not part of the deal records we keep after an
        account closes (section 9): those keep Green Light&apos;s own price
        recommendation and risk rating, but no YouTube figures and no metric
        calculated from them, and a deal room priced on your verified YouTube
        audience does not store the reasoning that quotes it. Questions or
        complaints about how we handle Google user data can be sent to{" "}
        <a href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</a>.
      </p>

      <h2>6. Meta and Instagram data</h2>
      <p>
        If you connect an Instagram professional account, we request access to
        its follower count, post count, the view counts of your recent posts
        (we keep only their median) and your audience&apos;s country breakdown,
        and to recent post captions if you ask us to detect your content niche.
        If you press &ldquo;Read my comments&rdquo;, we also read the text of the
        comments under your latest posts and send it to our AI provider once to
        summarise what your audience likes and asks for; the comments and the
        summary are not stored.
      </p>
      <p>
        We use it only for your media kit, pricing suggestions, niche detection and the audience summary,
        we do not use it for advertising,
        and we do not sell or transfer it. Disconnecting in your media kit
        settings deletes the tokens and clears the derived figures immediately.
        You can also remove Green Light from your Instagram or Facebook apps
        settings.
      </p>
      <p>
        Separately, if you opt into WhatsApp notifications we send your number
        and the notification text to Meta&apos;s WhatsApp Business API to
        deliver the message.
      </p>

      <h2>6a. Twitch, Kick and TikTok accounts</h2>
      <p>
        If you connect a Twitch, Kick or TikTok account, you sign in on that
        platform&apos;s own site and we receive an access token for your
        account. With it we read only: your account&apos;s id and handle, and
        where the platform provides them your follower count, your number of
        videos and the view counts of your most recent videos (we store their
        median, and, for the G room, each recent video&apos;s count once a day
        during its first 28 days; section 4c). We ask for no permission to post, message or change anything,
        and these platforms give us no information about where your audience
        is, so that part of your media kit stays self-reported.
      </p>
      <p>
        We use the connection to show that the account is yours and to keep
        those numbers current in your media kit and in the price
        recommendations made for your offers. We do not use it for advertising
        and we do not sell or transfer it. One platform account can be
        connected to only one Green Light account. Disconnecting in your media
        kit deletes the token and clears the synced numbers immediately; you
        can also remove Green Light from the app permissions in your Twitch,
        Kick or TikTok settings.
      </p>

      <h2>6b. Facebook Pages</h2>
      <p>
        If you connect Facebook, you sign in on Facebook and we receive an
        access token. With it we read the list of Pages you manage and, for the
        Page with the most followers, its id, name, follower count and the view
        counts of its recent videos (we store their median). We never post,
        message or change anything. Disconnecting in your media kit deletes the
        token and clears the synced numbers immediately; you can also remove
        Green Light in your Facebook settings.
      </p>

      <h2>7. Who else processes your data</h2>
      <p>
        We do not sell personal data and we do not share it for advertising. We
        use these providers to run the service, each processing only what their
        function requires:
      </p>
      <ul>
        <li>
          <strong>Supabase</strong> — database, authentication and storage. Our
          database is hosted in Frankfurt, Germany.
        </li>
        <li>
          <strong>Vercel</strong> — application hosting and server logs.
        </li>
        <li>
          <strong>Resend</strong> — receiving forwarded email and sending
          platform email on a creator&apos;s behalf.
        </li>
        <li>
          <strong>Groq</strong> — the AI service that produces price
          recommendations, risk ratings and draft replies (see section 4), and
          turns the opening seconds of videos you choose into text (section 4b).
          Before 23 November 2026 this was <strong>NVIDIA</strong>.
        </li>
        <li>
          <strong>Google</strong> — YouTube statistics and analytics you have
          connected, and the malicious-URL check applied to links in offers.
        </li>
        <li>
          <strong>The GDELT Project</strong> — a public news index that our
          server searches with a niche or game name (and nothing about you) to
          show headlines in the Content Plan.
        </li>
        <li>
          <strong>Meta</strong> — Instagram insights and Facebook Page counts you have connected, and
          WhatsApp notification delivery if you opted in.
        </li>
        <li>
          <strong>Twitch, Kick and TikTok</strong> — only if you connect an
          account there (section 6a).
        </li>
        <li>
          <strong>IP2WHOIS</strong> — public domain registration lookups for
          sponsor domains.
        </li>
        <li>
          <strong>Anthropic (Claude)</strong> — only if you add the Green Light
          connector to Claude and allow it; Anthropic receives the answers to
          the requests you make there under your own agreement with Anthropic,
          not as our provider (section 4b).
        </li>
      </ul>
      <p>
        We may also disclose data where the law requires it, to establish or
        defend a legal claim, or to a buyer if the business is sold — in which
        case we would tell you first.
      </p>
      <p>
        Our support runs on{" "}
        <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer">
          Discord
        </a>
        , which is a separate service with its own privacy policy. Anything you
        choose to tell us there is handled under Discord&apos;s terms as well as
        ours.
      </p>

      <h2>8. Where your data goes, and on what basis</h2>
      <p>
        Your account and deal data is stored in Frankfurt, Germany. Several of
        the providers listed above are established in the United States, so some
        personal data is transferred outside the European Economic Area and
        outside the Arab Republic of Egypt.
      </p>
      <p>
        <strong>Under the GDPR.</strong> Transfers to a country without an
        adequacy decision are made under the European Commission&apos;s Standard
        Contractual Clauses (Implementing Decision (EU) 2021/914) or, where the
        importer is certified, the EU–US Data Privacy Framework. We carry out a
        transfer impact assessment before relying on the Clauses and apply
        supplementary measures — encryption in transit and at rest, and
        minimisation of the fields sent — where the assessment calls for them.
      </p>
      <p>
        <strong>Under the PDPL.</strong> Article 14 of Law 151/2020 prohibits
        the cross-border transfer of personal data without a licence or permit
        from the Personal Data Protection Centre, except where the data subject
        has given explicit consent and the receiving jurisdiction affords a
        level of protection not less than that of the PDPL. We rely on that
        framework, hold contractual commitments from every processor listed
        above, and will hold the Centre&apos;s licence for the transfers that
        require one.
      </p>
      <p>
        A copy of the safeguards applying to any specific transfer is available
        on request to{" "}
        <a href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</a>.
      </p>

      <h2>9. How long we keep it</h2>
      <ul>
        <li>
          <strong>While your account is open</strong> — account, profile and
          audience data is kept for as long as you use Green Light.
        </li>
        <li>
          <strong>Deals and messages</strong> — kept for{" "}
          {RETENTION.dealsAndMessagesMonths} months after an account closes, so
          that a commission dispute or a question about a past deal can still be
          resolved, then deleted.
        </li>
        <li>
          <strong>Records of contact-exchange attempts</strong> — kept for{" "}
          {RETENTION.violationLogsMonths} months after closure, so a closure can
          be reviewed or appealed, then deleted.
        </li>
        <li>
          <strong>Platform access tokens</strong> — deleted immediately when you
          disconnect the account, when the platform reports that your
          authorization was revoked, and when your account closes.
        </li>
        <li>
          <strong>Data from YouTube</strong> — verified audience data and synced
          public channel statistics are deleted once they have not been
          refreshed for 30 days, and all YouTube API data is deleted within 7
          days of a disconnection, account closure or deletion request and within
          30 days of a revocation from your Google account (section 5). It is
          never kept in closed-account deal records. Figures you typed into your
          media kit yourself are not affected.
        </li>
        <li>
          <strong>Content Plan items</strong> — kept until you delete them, or
          until your account is closed, when they are deleted with it. A plan
          item is text you and the AI wrote; it is not automatically removed
          when you disconnect YouTube, so delete any item you do not want to
          keep. The channel profile we derive from YouTube is YouTube data and
          follows the YouTube rules above.
        </li>
        <li>
          <strong>Verification documents</strong> — identity card or passport
          photos and selfies are deleted as soon as the review is decided; other
          verification documents are deleted 12 months after the decision on the
          application (or after an abandoned draft was last changed).
        </li>
        <li>
          <strong>Deal payment records</strong> — where the creator is paid, the
          proof of transfer and the confirmation of receipt are kept with the
          deal for {RETENTION.financialRecordsYears} years, for the same
          accounting reason as invoices.
        </li>
        <li>
          <strong>Claude connector sign-ins</strong> — the record of each
          connection (section 4b) is kept while it is connected; a disconnected
          connection keeps only which Claude app it was and its dates, for
          security, until your account is
          closed, when every record is deleted.
        </li>
        <li>
          <strong>Content style</strong> — the last five versions you or Claude
          saved (section 4b), until you delete it on the My style page or close your
          account.
        </li>
        <li>
          <strong>Voice in videos</strong> — the text of the first 90 seconds of up
          to 5 videos you chose and what the AI learnt from it (section 4b),
          until you delete it on the My style page or close your account. The sound
          itself is not kept.
        </li>
        <li>
          <strong>G room</strong> — your videos&apos; per-day view counts for at
          most 60 days, deleted at once when you disconnect that platform; the
          weekly lessons until you close your account (section 4c).
        </li>
        <li>
          <strong>Rate-limit counters</strong> — overwritten continuously; they
          hold only a count and a timestamp, never message content.
        </li>
        <li>
          <strong>Invoices and commission records</strong> — kept for{" "}
          {RETENTION.financialRecordsYears} years, because Article 26 of the
          Commercial Code (Law 17/1999) and the Unified Tax Procedures Law (Law
          206/2020) require commercial books to be retained for that period. This is a legal
          obligation, so it survives a deletion request; the records hold the
          amount, the date and the parties, not message content.
        </li>
      </ul>
      <p>
        When a retention period ends, data is deleted. Other data may instead be
        irreversibly anonymised; YouTube API data never is — it is always
        deleted. Backups are kept for at most 7 days, so a deletion reaches them
        within 7 days; a restored backup is re-processed for deletions before it
        is returned to service.
      </p>

      <h2>10. Your rights</h2>
      <p>
        Wherever you live, you can ask us to give you a copy of your data,
        correct it, delete it, restrict or object to how we use it, or provide
        it in a portable format. Where we rely on your consent — connected
        analytics accounts, WhatsApp notifications — you can withdraw it at any
        time without affecting what we did before you withdrew it.
      </p>
      <p>
        <strong>To delete your data:</strong> use{" "}
        <strong>Settings → Delete account</strong>. It takes effect at once:
        your connected platforms and all YouTube API data, your media kit,
        portfolio, content plan, photo and documents are deleted, your profile
        is anonymised, and you can no longer sign in. Deal rooms and their
        messages stay for the other side, under the name &quot;Deleted
        account&quot;, for the periods in section 9. While a deal is agreed or
        disputed it must be settled first. You can also write to{" "}
        <a href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</a> from the address
        on your account, or ask in the support channel. We will confirm, close
        the account, and delete your personal data within 30 days — and any
        YouTube API data within 7 days — apart from the records in section 9
        that we are keeping for a stated period and anything we must retain by
        law (neither of which contains YouTube API data). You can delete
        connected platform data yourself at any time by disconnecting the
        account in Green Light.
      </p>
      <h3>If the GDPR or UK GDPR applies to you</h3>
      <p>
        You have the rights of access (Art. 15), rectification (Art. 16),
        erasure (Art. 17), restriction of processing (Art. 18), notification of
        rectification or erasure to recipients (Art. 19), data portability
        (Art. 20), objection including to processing based on our legitimate
        interests (Art. 21), and not to be subject to a decision based solely on
        automated processing that produces legal or similarly significant
        effects (Art. 22). Section 4 explains why the analysis we run does not
        fall under Article 22: it produces advice a person is free to ignore,
        and no account is opened, closed, priced or refused by a model.
      </p>
      <p>
        You may lodge a complaint with the supervisory authority of your
        habitual residence, place of work or the place of the alleged
        infringement (Art. 77), and you have a right to an effective judicial
        remedy (Art. 79). We would rather you told us first so we can put it
        right, but you are not required to.
      </p>

      <h3>If the PDPL applies to you</h3>
      <p>
        Article 2 of Law 151/2020 gives you the right to know what personal data
        we hold and to access it, to withdraw a consent you previously gave, to
        correct, erase or amend it, to restrict its processing to a stated
        purpose, to be informed of any breach or infringement affecting it, and
        to object to processing or to a resulting outcome where it conflicts
        with your fundamental rights and freedoms. You may complain to the
        Personal Data Protection Centre established under Article 19.
      </p>

      <h3>If you are a California resident</h3>
      <p>
        We do not sell personal information or share it for cross-context
        behavioural advertising. California residents may exercise the rights to
        know, delete and correct by writing to{" "}
        <a href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</a>.
      </p>

      <h2>11. Keeping it safe</h2>
      <p>
        Data is encrypted in transit and at rest. Access between accounts is
        enforced at the database level, not only in the application, so one
        account cannot read another&apos;s deals or messages even if the
        application were to misbehave. Contact details are filtered out of
        messages before storage. Access to production data is restricted to
        administrators who need it.
      </p>
      <p>
        We review access, dependencies and the row-level rules that separate one
        account from another as part of every release, and we keep an audit
        trail of administrative actions on accounts.
      </p>
      <h3>If something goes wrong</h3>
      <p>
        No system is perfectly secure. If a personal data breach occurs we will:
      </p>
      <ul>
        <li>
          notify the competent supervisory authority without undue delay and, in
          any event, within <strong>72 hours</strong> of becoming aware of it,
          as required by GDPR Art. 33 — and, where the PDPL applies, notify the
          Personal Data Protection Centre within the 72-hour period set by
          Article 7 of Law 151/2020 and its Executive Regulations;
        </li>
        <li>
          notify you directly within three (3) business days of notifying the
          Personal Data Protection Center, as Article 5 of the Executive
          Regulations requires (and, where the GDPR applies, without undue delay
          where the breach is likely to result in a high risk to you),
          describing what happened, what data was involved, what we have done
          and what you should do;
        </li>
        <li>
          document the facts, effects and remedial action taken for every
          breach, whether or not it was notifiable.
        </li>
      </ul>
      <p>
        To report a vulnerability, write to{" "}
        <a href={`mailto:${SECURITY_EMAIL}`}>{SECURITY_EMAIL}</a>. We will not
        pursue a claim against anyone who reports one in good faith and gives us
        a reasonable chance to fix it before disclosing it.
      </p>

      <h2>12. Children</h2>
      <p>
        Green Light is not offered to anyone under 18. An account someone
        opens on Get Started stays on hold until our team has reviewed their
        details and documents by hand and approved it, and we do not approve
        an account we believe belongs to a child. We do not knowingly collect
        personal data from children, and we do not process the data of a child
        under Article 12 of the PDPL, which requires the consent of a guardian.
      </p>
      <p>
        If you believe a person under 18 holds an account, write to{" "}
        <a href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</a>. We will close
        it and erase the associated personal data without undue delay.
      </p>

      <h2>13. Changes</h2>
      <p>
        We will update this policy as the product changes. The date at the top
        shows the current revision, and we will notify account holders before a
        material change takes effect.
      </p>

      <h2>14. Contact</h2>
      <p>
        <a href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</a> for anything in
        this policy. See also our <Link href="/terms">Terms of Service</Link>.
      </p>
    </LegalPage>
  );
}
