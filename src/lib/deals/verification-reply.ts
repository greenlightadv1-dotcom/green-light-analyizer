/**
 * The reply a creator can send to a sender the verdict could not place
 * (`needs_verification`): a polite, transparent request to confirm who they
 * are before any rates are discussed. Nothing here tricks the sender — it asks
 * for exactly the proof that would turn the verdict into "trusted" (a message
 * from the company's own address, a role, a public page), and the creator reads
 * and sends it themselves through the ordinary relay.
 *
 * Pure and deterministic, like reply-template.ts. English by default (sponsors
 * write to creators in English); Arabic when the offer itself was Arabic.
 */

export type VerificationReplyInput = {
  creatorName: string;
  senderName?: string | null;
  /** The brand the sender claims to represent, if one was detected. */
  claimedBrand?: string | null;
  /** Language of the offer text; Arabic script switches the reply to Arabic. */
  offerText: string;
};

const ARABIC = /[؀-ۿ]/;

export function buildVerificationReply(input: VerificationReplyInput): string {
  const arabic = ARABIC.test(input.offerText);
  const brand = input.claimedBrand?.trim() || null;
  const greet = input.senderName?.trim();

  if (arabic) {
    return [
      greet ? `أهلاً ${greet}،` : "أهلاً،",
      "",
      "شكراً على تواصلك واهتمامك. قبل ما نتكلم في التفاصيل والأسعار، محتاج أتأكد من هوية الجهة الراعية:",
      brand ? `- ممكن تأكد إنك بتمثل ${brand} وتراسلني من البريد الرسمي للشركة؟` : "- ممكن تعرّفني باسم الشركة ودورك فيها؟",
      "- رابط صفحة رسمية (موقع أو لينكدإن) فيها اسمك أو فريقك.",
      "- نوع التعاون المطلوب والمنصات والمدة المتوقعة.",
      "",
      "أول ما يوصلني ده نكمل على طول.",
      "",
      `تحياتي،\n${input.creatorName}`,
    ].join("\n");
  }

  return [
    greet ? `Hi ${greet},` : "Hi,",
    "",
    "Thank you for reaching out. Before we discuss details and rates, I'd like to confirm who I'm speaking with:",
    brand
      ? `- Could you confirm you represent ${brand}, ideally by writing to me from the company's official email address?`
      : "- Could you tell me the company you represent and your role there?",
    "- A link to an official public page (company site or LinkedIn) that lists you or your team.",
    "- The type of collaboration, platforms and timeline you have in mind.",
    "",
    "Once I have that, I'm happy to move forward.",
    "",
    `Best regards,\n${input.creatorName}`,
  ].join("\n");
}
