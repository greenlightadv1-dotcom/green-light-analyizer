/**
 * The creator's own price list (owner request, 2026-12-19): the Media Kit
 * section where the creator sets a price per deliverable, and the Discover
 * table where a company sees it beside the stats price.
 *
 * English and Arabic are written out. French, Spanish and German reuse the
 * English text for now, the same arrangement as app-redesign.ts.
 */
export const rateCardEn = {
  rateCard: {
    title: "Your prices on this platform",
    intro:
      "Set your own fixed price for each type of content. Companies see it next to the price your stats give. If your stats give a higher price, the stats price is the one that counts.",
    statsHint: "Your saved stats give {price}",
    noStats: "Add your average views to see the stats price",
    placeholder: "Not set",
    invalidPrice: "Each price must be a positive amount in US dollars, up to 1,000,000, with at most two decimals.",
    notSavedYet: "Your stats were saved, but your prices could not be saved yet. Try again later.",
    companyTitle: "Prices",
    companyIntro:
      "The creator's own price beside the price their stats give. When the stats price is higher, it is the one that counts.",
    colType: "Content",
    colStats: "Stats price",
    colCreator: "Creator's price",
    colPrice: "Price that counts",
    basisStats: "stats price is higher",
    basisCreator: "creator's price",
    notSet: "Not set",
    none: "No prices yet.",
  },
};

export const rateCardAr: typeof rateCardEn = {
  rateCard: {
    title: "أسعارك على هذه المنصة",
    intro:
      "حدّد سعرك الثابت لكل نوع من المحتوى. تراه الشركات بجانب السعر الذي تعطيه إحصائياتك، وإذا كان سعر الإحصائيات أعلى فهو المعتمد.",
    statsHint: "إحصائياتك المحفوظة تعطي {price}",
    noStats: "أضف متوسط مشاهداتك ليظهر سعر الإحصائيات",
    placeholder: "غير محدد",
    invalidPrice: "يجب أن يكون كل سعر مبلغًا موجبًا بالدولار الأمريكي، حتى مليون، وبرقمين عشريين على الأكثر.",
    notSavedYet: "حُفظت إحصائياتك، لكن تعذّر حفظ أسعارك الآن. حاول مرة أخرى لاحقًا.",
    companyTitle: "الأسعار",
    companyIntro:
      "سعر صانع المحتوى نفسه بجانب السعر الذي تعطيه إحصائياته. إذا كان سعر الإحصائيات أعلى فهو المعتمد.",
    colType: "نوع المحتوى",
    colStats: "سعر الإحصائيات",
    colCreator: "سعر صانع المحتوى",
    colPrice: "السعر المعتمد",
    basisStats: "سعر الإحصائيات أعلى",
    basisCreator: "سعر صانع المحتوى",
    notSet: "غير محدد",
    none: "لا توجد أسعار بعد.",
  },
};
