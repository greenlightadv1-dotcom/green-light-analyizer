import "server-only";

/**
 * Runtime configuration report.
 *
 * Every optional integration in this product degrades quietly by design — the
 * analyzer falls back to a rule-based estimate without an AI key configured, the webhook
 * returns 503 without a signing secret, the relay records an error without a
 * Resend key. That is the right behaviour, and it is also exactly how a
 * deployment ends up half-working with nobody able to say which half.
 *
 * This reports which variables are present. It reports **presence only** —
 * never a value, never a prefix, never a length. A page that renders "your key
 * starts with sk_live_ab…" has leaked part of the key to anyone who can see
 * the page.
 */

export type ConfigItem = {
  name: string;
  set: boolean;
  required: boolean;
  /** What stops working when this is missing. */
  impact: string;
};

export type ConfigReport = {
  items: ConfigItem[];
  missingRequired: string[];
  ready: boolean;
};

export function readConfigReport(): ConfigReport {
  const items: ConfigItem[] = [
    {
      name: "NEXT_PUBLIC_SUPABASE_URL",
      set: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
      required: true,
      impact: "Nothing works — no database connection at all.",
    },
    {
      name: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      set: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
      required: true,
      impact: "Nobody can sign in.",
    },
    {
      name: "SUPABASE_SERVICE_ROLE_KEY",
      set: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
      required: true,
      impact:
        "No account creation, no forced password reset, no messages, no inbound email. Most of the product is inert.",
    },
    {
      name: "NEXT_PUBLIC_INBOUND_DOMAIN",
      set: Boolean(process.env.NEXT_PUBLIC_INBOUND_DOMAIN),
      required: false,
      impact:
        "Falls back to analyze.greenlightadvs.com. Wrong only if the real inbound domain differs.",
    },
    {
      name: "NVIDIA_API_KEY",
      set: Boolean(process.env.NVIDIA_API_KEY),
      required: false,
      impact:
        "The only AI provider. Without it the Deal Co-Pilot falls back to a rule-based estimate, labelled as such in the UI, and replies fall back to written templates. Deals are still priced, just not by AI.",
    },
    {
      name: "AI_ENDPOINT",
      set: Boolean(process.env.AI_ENDPOINT),
      required: false,
      impact:
        "Optional. Points the one AI call at another OpenAI-compatible host (e.g. Groq: https://api.groq.com/openai/v1/chat/completions); NVIDIA_API_KEY and NVIDIA_MODEL then hold that host's key and model. Unset, or not an https …/chat/completions URL, means NVIDIA.",
    },
    {
      name: "GROQ_API_KEY",
      set: Boolean(process.env.GROQ_API_KEY),
      required: false,
      impact:
        "Transcribes the first 90 seconds of the videos a creator uploads under Settings → Your voice in videos (Groq Whisper). Without it, or a Groq AI_ENDPOINT whose key can be reused, the upload says transcription isn't switched on; nothing else changes.",
    },
    {
      name: "NVIDIA_MODEL",
      set: Boolean(process.env.NVIDIA_MODEL),
      required: false,
      impact:
        "Defaults to meta/llama-3.3-70b-instruct. NVIDIA_MODEL WINS over the code default, so this is what production actually runs. A typo is not an error — the call 404s and the product quietly serves rule-based output. A vision model works but is slower for no benefit: nothing here sends an image.",
    },
    {
      name: "RESEND_API_KEY",
      set: Boolean(process.env.RESEND_API_KEY),
      required: false,
      impact:
        "Creator replies are stored but never reach the company, and POST /api/emails/send returns 503, so no outreach or system-notification email is sent.",
    },
    {
      name: "RESEND_INBOUND_WEBHOOK_SECRET",
      set: Boolean(process.env.RESEND_INBOUND_WEBHOOK_SECRET),
      required: false,
      impact:
        "The inbound webhook returns 503 and refuses every delivery. No offer ever becomes a deal room.",
    },
    {
      name: "ROLE_MAILBOX_FORWARD_TO",
      set: Boolean(process.env.ROLE_MAILBOX_FORWARD_TO),
      required: false,
      impact:
        "Mail to support@, privacy@, security@, legal@ and deals@ is recorded but forwarded to nobody. These addresses are published on the Support page and in the legal pages.",
    },
    {
      name: "NEWS_MONITORING_ENABLED",
      set: Boolean(process.env.NEWS_MONITORING_ENABLED),
      required: false,
      impact:
        "Scheduled official-news refresh is off. Admins can still refresh by hand at /admin/news. Turning it on also needs CRON_SECRET and a schedule for /api/cron/news-refresh.",
    },
    {
      name: "RESEND_FROM_ADDRESS",
      set: Boolean(process.env.RESEND_FROM_ADDRESS),
      required: false,
      impact:
        "Relayed email is sent from deals@<inbound domain>. That address must be a verified sender in Resend.",
    },
    {
      name: "GOOGLE_SAFE_BROWSING_API_KEY",
      set: Boolean(process.env.GOOGLE_SAFE_BROWSING_API_KEY),
      required: false,
      impact:
        "The Manual Analyzer's domain/security check shows 'unavailable' for the phishing/malware signal instead of a real result.",
    },
    {
      name: "IP2WHOIS_API_KEY",
      set: Boolean(process.env.IP2WHOIS_API_KEY),
      required: false,
      impact:
        "The Manual Analyzer's domain/security check shows 'unavailable' for the WHOIS/company-profile signal instead of a real result.",
    },
    {
      name: "YOUTUBE_API_KEY",
      set: Boolean(process.env.YOUTUBE_API_KEY),
      required: false,
      impact:
        "\"Sync from YouTube\" on Media Kit (subscriber/lifetime-view counts) fails with a clear error instead of syncing.",
    },
    {
      name: "NEXT_PUBLIC_APP_URL",
      set: Boolean(process.env.NEXT_PUBLIC_APP_URL),
      required: false,
      impact:
        "YouTube/Instagram OAuth connect buttons show 'not configured' — the redirect_uri can't be built without a known base URL.",
    },
    {
      name: "GOOGLE_OAUTH_CLIENT_ID",
      set: Boolean(process.env.GOOGLE_OAUTH_CLIENT_ID),
      required: false,
      impact:
        "Connecting YouTube for verified audience geography shows 'not configured' to every creator instead of connecting.",
    },
    {
      name: "GOOGLE_OAUTH_CLIENT_SECRET",
      set: Boolean(process.env.GOOGLE_OAUTH_CLIENT_SECRET),
      required: false,
      impact: "Same as GOOGLE_OAUTH_CLIENT_ID — both are needed together.",
    },
    {
      name: "CRON_SECRET",
      set: Boolean(process.env.CRON_SECRET),
      // Required: without it the scheduled jobs refuse to run. That includes
      // the 12-month identity-document purge (0040), and, once YouTube OAuth
      // is configured, the 30-day YouTube data cleanup.
      required: true,
      impact:
        "Every scheduled job refuses its calls: identity and company documents older than the 12-month retention period are not deleted (/api/cron/verification-retention), and the daily YouTube data cleanup (/api/cron/youtube-data-freshness) does not run. Must be 16+ characters.",
    },
    {
      name: "INSTAGRAM_APP_ID",
      set: Boolean(process.env.INSTAGRAM_APP_ID),
      required: false,
      impact:
        "Instagram connection (Instagram Login, no Facebook Page needed) is not offered. This is the Instagram app id from Meta App Dashboard > Instagram > API setup with Instagram login, not META_APP_ID.",
    },
    {
      name: "INSTAGRAM_APP_SECRET",
      set: Boolean(process.env.INSTAGRAM_APP_SECRET),
      required: false,
      impact: "Same as INSTAGRAM_APP_ID — both are needed together.",
    },
    {
      name: "META_APP_ID",
      set: Boolean(process.env.META_APP_ID),
      required: false,
      impact: "Facebook Pages connection is not offered.",
    },
    {
      name: "META_APP_SECRET",
      set: Boolean(process.env.META_APP_SECRET),
      required: false,
      impact: "Same as META_APP_ID — both are needed together.",
    },
    {
      name: "NEXT_PUBLIC_LIVE_CONNECTIONS",
      set: Boolean(process.env.NEXT_PUBLIC_LIVE_CONNECTIONS),
      required: false,
      impact:
        "Comma-separated platforms whose connection is switched on: instagram, twitch, kick, tiktok. A platform not listed is not offered, even with credentials. It is read at build time, so redeploy after changing it.",
    },
    {
      name: "TWITCH_CLIENT_ID",
      set: Boolean(process.env.TWITCH_CLIENT_ID) && Boolean(process.env.TWITCH_CLIENT_SECRET),
      required: false,
      impact:
        "Twitch account connection (with TWITCH_CLIENT_SECRET). Without both, Twitch stays self-reported. Redirect URL to register: <app URL>/api/connect/twitch/callback.",
    },
    {
      name: "KICK_CLIENT_ID",
      set: Boolean(process.env.KICK_CLIENT_ID) && Boolean(process.env.KICK_CLIENT_SECRET),
      required: false,
      impact:
        "Kick account connection (with KICK_CLIENT_SECRET). Without both, Kick stays self-reported. Redirect URL to register: <app URL>/api/connect/kick/callback.",
    },
    {
      name: "TIKTOK_CLIENT_KEY",
      set: Boolean(process.env.TIKTOK_CLIENT_KEY) && Boolean(process.env.TIKTOK_CLIENT_SECRET),
      required: false,
      impact:
        "TikTok account connection (with TIKTOK_CLIENT_SECRET). Also needs TikTok's app review for user.info.stats and video.list. Redirect URL to register: <app URL>/api/connect/tiktok/callback.",
    },
    {
      name: "SUPABASE_WEBHOOK_SECRET",
      set: Boolean(process.env.SUPABASE_WEBHOOK_SECRET),
      required: false,
      impact:
        "POST /api/webhooks/supabase returns 503 and refuses every delivery — no database-change notification ever reaches Discord.",
    },
    {
      name: "DISCORD_SUPABASE_WEBHOOK_URL",
      set: Boolean(process.env.DISCORD_SUPABASE_WEBHOOK_URL),
      required: false,
      impact:
        "Database-change deliveries to /api/webhooks/supabase are accepted but never posted — the Discord channel stays silent.",
    },
    {
      name: "DISCORD_GITHUB_WEBHOOK_URL",
      set: Boolean(process.env.DISCORD_GITHUB_WEBHOOK_URL),
      required: false,
      impact:
        "GitHub activity has nowhere to post yet — point a GitHub webhook or CI step at a route that calls sendDiscordLog(\"github\", …) once one exists.",
    },
    {
      name: "DISCORD_DEPLOYS_WEBHOOK_URL",
      set: Boolean(process.env.DISCORD_DEPLOYS_WEBHOOK_URL),
      required: false,
      impact:
        "Deploy notifications have nowhere to post yet — point a Vercel deploy hook or CI step at a route that calls sendDiscordLog(\"deploys\", …) once one exists.",
    },
    {
      name: "WHATSAPP_ACCESS_TOKEN",
      set: Boolean(process.env.WHATSAPP_ACCESS_TOKEN),
      required: false,
      impact:
        "The WhatsApp notification switch in Settings still saves, but no WhatsApp message is sent.",
    },
    {
      name: "WHATSAPP_PHONE_NUMBER_ID",
      set: Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID),
      required: false,
      impact: "Same as WHATSAPP_ACCESS_TOKEN — both are needed together.",
    },
  ];

  const missingRequired = items
    .filter((i) => i.required && !i.set)
    .map((i) => i.name);

  return { items, missingRequired, ready: missingRequired.length === 0 };
}
