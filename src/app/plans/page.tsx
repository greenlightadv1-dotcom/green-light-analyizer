import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { WHATSAPP_PHONE, WHATSAPP_URL } from "@/lib/constants/contact";
import { FREE_MONTHS, INTERNATIONAL_PRICE_USD, MENA_PRICE_USD } from "@/lib/billing/pricing";
import { COMPANY_COMMISSION, CREATOR_COMMISSION, PLATFORM_FEE } from "@/lib/plans";
import { ENTITY_ADDRESS, ENTITY_NAME, SUPPORT_EMAIL, TERMS_LAST_UPDATED } from "@/lib/constants/legal";

export const metadata: Metadata = {
  title: "Creator subscription and refunds",
  description: "The price of the Green Light creator subscription and its refund policy.",
};

/** Public on purpose: a payment provider reads the price and policy signed out. */
export default function PlansPage() {
  return (
    <LegalPage
      lastUpdated={TERMS_LAST_UPDATED}
      title="Creator subscription and refunds"
      summary="What a creator pays each month, and when it can be refunded."
    >
      <section dir="rtl" lang="ar">
        <h2>اشتراك صانع المحتوى</h2>
        <p>
          لمصر والمنطقة العربية: <strong>{MENA_PRICE_USD} دولار شهريًا</strong>، وخارجها{" "}
          {INTERNATIONAL_PRICE_USD} دولار. {FREE_MONTHS === 1 ? "أول شهر مجاني لصانع المحتوى اللي يقدّم من عرض الشهر المجاني على موقعنا." : null} السعر بالدولار، وتدفع
          بعملتك العادية. الشركات لا تدفع اشتراكًا.
        </p>
        <p>
          الاشتراك بيفتح أدوات المحتوى اليومية: غرفة G ورسمها البياني، وخطة المحتوى، ولوحة الأفكار والأخبار،
          وأسلوبي. أما تحليل العروض وغرف الصفقات والميديا كيت والصفقات مع الشركات فمجانية لكل صانع محتوى في
          حدود يومية. وعلى كل صفقة رسوم منصة {PLATFORM_FEE} ({COMPANY_COMMISSION} على الشركة و{CREATOR_COMMISSION} على صانع المحتوى).
        </p>
        <p>التفعيل يتم عن طريق فريق الدعم بعد تأكيد الدفع.</p>
        <h2>الإلغاء والاسترداد</h2>
        <p>
          بعد تفعيل الاشتراك لا يمكن إلغاؤه أو استرداد قيمته، إلا في الحالات التي يوجبها القانون، أو
          المنصوص عليها في البند 14 من شروط الخدمة.
        </p>
      </section>

      <h2>Creator subscription</h2>
      <p>
        In Egypt and the Arab region: <strong>USD {MENA_PRICE_USD} a month</strong>. Elsewhere: USD{" "}
        {INTERNATIONAL_PRICE_USD}. {FREE_MONTHS === 1 ? "A creator who applies through the free-month offer on our website gets the first month free." : null} Prices are in US
        dollars and you pay in your own currency. Companies pay no subscription. Our team activates it
        once the payment is confirmed.
      </p>
      <p>
        The subscription opens the daily content tools: the G room and its chart, the content plan, the
        ideas board and news, and My style. Analysing offers, deal rooms, the media kit and deals with
        companies are free for every creator, within daily limits. Each deal carries a {PLATFORM_FEE}{" "}
        platform fee ({COMPANY_COMMISSION} the company&apos;s and {CREATOR_COMMISSION} the creator&apos;s).
      </p>
      <h2>Cancellation and refunds</h2>
      <p>
        Once activated, a subscription cannot be cancelled or refunded, except where the law requires
        it or as set out in section 14 of the <a href="/terms">Terms of Service</a>.
      </p>

      <h2>Contact</h2>
      <p>
        {ENTITY_NAME}, {ENTITY_ADDRESS}. Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>,
        phone <a href={WHATSAPP_URL}><span dir="ltr">{WHATSAPP_PHONE}</span></a>.
      </p>
    </LegalPage>
  );
}
