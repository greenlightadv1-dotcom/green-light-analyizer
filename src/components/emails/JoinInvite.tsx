import { Body, Container, Head, Hr, Html, Link, Text } from "@react-email/components";

/**
 * "Invite to join" email (2026-12-22, made lighter 2026-12-23). It should look
 * like a short business email from a company, not a newsletter: a small text
 * wordmark (no image, no dark banner), the member's own words, one modest
 * "Apply" link styled as a small outlined button, a company signature, and a
 * small line on why the reader got it and how to stop these invitations.
 * Heavily designed mail (banners, big coloured buttons, images) is what mail
 * providers sort into "Promotions"; a light layout has a better chance of the
 * main inbox, though the provider always decides.
 * The member's text is plain text (no links, checked in lib/invites/rules.ts);
 * the only links are ours.
 */
export interface JoinInviteProps {
  language: "ar" | "en";
  message: string;
  ctaUrl: string;
  stopUrl: string;
  inviterName: string;
}

const FOREST = "#0F3B2C";
const ACCENT = "#276F0A";
const INK = "#202124";
const MUTED = "#6B6F6A";

const COPY = {
  ar: {
    apply: "قدّم على Green Light",
    tagline: "مدير أعمالك الشخصي لصفقات الرعاية",
    why: (name: string) =>
      name
        ? `وصلك الإيميل ده لأن ${name} كتب عنوانك على Green Light. مش هنضيف عنوانك لأي قائمة.`
        : "وصلك الإيميل ده لأن حد من أعضاء Green Light كتب عنوانك. مش هنضيف عنوانك لأي قائمة.",
    stop: "أوقف الدعوات لعنواني",
  },
  en: {
    apply: "Apply on Green Light",
    tagline: "Your personal business manager for sponsorship deals",
    why: (name: string) =>
      name
        ? `You got this email because ${name} typed your address on Green Light. Your address is not added to any list.`
        : "You got this email because a Green Light member typed your address. Your address is not added to any list.",
    stop: "Stop invitations to my address",
  },
} as const;

export function JoinInvite({ language, message, ctaUrl, stopUrl, inviterName }: JoinInviteProps) {
  const copy = COPY[language];
  const dir = language === "ar" ? "rtl" : "ltr";
  const align = language === "ar" ? "right" : "left";
  const font = language === "ar" ? "Tahoma, Arial, sans-serif" : "Arial, Helvetica, sans-serif";

  return (
    <Html lang={language} dir={dir}>
      <Head />
      <Body style={{ margin: 0, padding: "24px 12px", backgroundColor: "#ffffff", fontFamily: font }}>
        <Container style={{ maxWidth: 560, direction: dir, textAlign: align }}>
          <Text style={{ margin: "0 0 20px", fontSize: 15, fontWeight: 700, letterSpacing: "0.04em", direction: "ltr", textAlign: align }}>
            <span style={{ color: FOREST }}>GREEN</span>
            <span style={{ color: ACCENT }}> LIGHT</span>
          </Text>

          <Text style={{ margin: "0 0 20px", fontSize: 15, lineHeight: "24px", color: INK, whiteSpace: "pre-wrap", textAlign: align }}>
            {message}
          </Text>

          <Text style={{ margin: "0 0 28px", textAlign: align }}>
            <Link
              href={ctaUrl}
              style={{
                display: "inline-block",
                padding: "9px 18px",
                border: `1px solid ${FOREST}`,
                borderRadius: 8,
                color: FOREST,
                fontSize: 14,
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              {copy.apply}
            </Link>
          </Text>

          <Text style={{ margin: 0, fontSize: 14, lineHeight: "20px", color: INK, fontWeight: 700, textAlign: align }}>Green Light</Text>
          <Text style={{ margin: 0, fontSize: 13, lineHeight: "20px", color: MUTED, textAlign: align }}>{copy.tagline}</Text>
          <Text style={{ margin: "0 0 20px", fontSize: 13, lineHeight: "20px", textAlign: align }}>
            <Link href="https://greenlightadvs.com" style={{ color: ACCENT, textDecoration: "none" }} dir="ltr">
              greenlightadvs.com
            </Link>
          </Text>

          <Hr style={{ borderColor: "#E7E5DD", margin: "0 0 12px" }} />
          <Text style={{ margin: "0 0 4px", fontSize: 12, lineHeight: "18px", color: "#80868b", textAlign: align }}>{copy.why(inviterName)}</Text>
          <Text style={{ margin: 0, fontSize: 12, lineHeight: "18px", textAlign: align }}>
            <Link href={stopUrl} style={{ color: "#80868b", textDecoration: "underline" }}>
              {copy.stop}
            </Link>
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export default JoinInvite;
