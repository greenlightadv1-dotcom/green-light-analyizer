import { Body, Button, Container, Head, Hr, Html, Link, Preview, Section, Text } from "@react-email/components";

/**
 * "Invite to join" email (2026-12-22). One member's own words, one button to
 * the application, and a footer that says why the reader got it and how to
 * stop these invitations. The member's text is plain text (no links, checked
 * in lib/invites/rules.ts); the only links are ours.
 */
export interface JoinInviteProps {
  language: "ar" | "en";
  message: string;
  ctaUrl: string;
  stopUrl: string;
  inviterName: string;
}

const FOREST = "#0F3B2C";
const FOREST_DARK = "#0A2A1F";
const GREEN = "#62E823";
const INK = "#0E1210";
const CANVAS = "#F4F3EE";

const COPY = {
  ar: {
    cta: "قدّم على Green Light",
    why: (name: string) =>
      name
        ? `وصلك الإيميل ده لأن ${name} كتب عنوانك على Green Light وطلب نبعتلك دعوة. مش هنضيف عنوانك لأي قائمة.`
        : "وصلك الإيميل ده لأن حد من أعضاء Green Light كتب عنوانك وطلب نبعتلك دعوة. مش هنضيف عنوانك لأي قائمة.",
    stop: "مش عايز دعوات تانية؟ أوقف الدعوات لعنوانك",
  },
  en: {
    cta: "Apply on Green Light",
    why: (name: string) =>
      name
        ? `You got this email because ${name} typed your address on Green Light and asked us to send you an invitation. Your address is not added to any list.`
        : "You got this email because a Green Light member typed your address and asked us to send you an invitation. Your address is not added to any list.",
    stop: "Don't want more invitations? Stop invitations to this address",
  },
} as const;

export function JoinInvite({ language, message, ctaUrl, stopUrl, inviterName }: JoinInviteProps) {
  const copy = COPY[language];
  const dir = language === "ar" ? "rtl" : "ltr";
  const align = language === "ar" ? "right" : "left";
  const font = language === "ar" ? "Tahoma, 'Segoe UI', Arial, sans-serif" : "Helvetica, Arial, sans-serif";
  const preview = message.split("\n").find((l) => l.trim().length > 12) ?? message;

  return (
    <Html lang={language} dir={dir}>
      <Head />
      <Preview>{preview.slice(0, 120)}</Preview>
      <Body style={{ backgroundColor: CANVAS, margin: 0, padding: "32px 0", fontFamily: font }}>
        <Container style={{ backgroundColor: "#FFFFFF", borderRadius: 24, overflow: "hidden", maxWidth: 520, direction: dir }}>
          <Section style={{ backgroundColor: FOREST_DARK, padding: "20px 32px", textAlign: align }}>
            <Text style={{ margin: 0, fontSize: 18, fontWeight: 700, direction: "ltr", textAlign: align }}>
              <span style={{ color: "#FFFFFF" }}>GREEN</span>
              <span style={{ color: GREEN }}> LIGHT</span>
            </Text>
          </Section>

          <Section style={{ padding: "32px", textAlign: align }}>
            <Text style={{ margin: "0 0 24px", fontSize: 15, lineHeight: "25px", color: INK, whiteSpace: "pre-wrap", textAlign: align }}>
              {message}
            </Text>
            <Button
              href={ctaUrl}
              style={{
                backgroundColor: GREEN,
                color: FOREST_DARK,
                fontSize: 15,
                fontWeight: 700,
                padding: "13px 26px",
                borderRadius: 999,
                textDecoration: "none",
              }}
            >
              {copy.cta}
            </Button>
          </Section>

          <Hr style={{ borderColor: "#E7E5DD", margin: "8px 0" }} />

          <Section style={{ padding: "0 32px 28px", textAlign: align }}>
            <Text style={{ margin: "0 0 8px", fontSize: 12, lineHeight: "19px", color: "#6B6F6A", textAlign: align }}>
              {copy.why(inviterName)}
            </Text>
            <Text style={{ margin: 0, fontSize: 12, lineHeight: "19px", textAlign: align }}>
              <Link href={stopUrl} style={{ color: FOREST, textDecoration: "underline" }}>
                {copy.stop}
              </Link>
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

export default JoinInvite;
