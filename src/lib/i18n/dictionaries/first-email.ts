/** First email from a Manual Analyzer room (lib/email/first-contact.ts). fr/es/de reuse English. */
export const firstEmailEn = {
  firstEmail: {
    title: "Check the address before we send",
    body: "Green Light will email this address for you. You can send one message until they reply; after that the room works as usual. If the address is wrong, analyze the offer again with the right one.",
    confirm: "Yes, send it",
    address: "Not sent: this address can't receive replies. Analyze the offer again with the sender's own address.",
    risky: "Not sent: this offer is rated high risk, so Green Light won't email the sender.",
    stopped: "Not sent: this address asked not to get emails from Green Light.",
    waiting: "Not sent: you already emailed this address. You can write again once they reply.",
    link: "Not sent: the first message can't contain a link or a website address. Remove it and send again.",
    limit: "Not sent: you've reached today's limit of 5 new addresses. Try again tomorrow.",
    busy: "Not sent: another message is being sent. Wait a few seconds and try again.",
    unavailable: "Not sent: emailing new addresses isn't available right now. Try again later.",
  },
};

export const firstEmailAr: typeof firstEmailEn = {
  firstEmail: {
    title: "راجع العنوان قبل الإرسال",
    body: "Green Light هيبعت إيميل للعنوان ده نيابةً عنك. تقدر تبعت رسالة واحدة لحد ما يردوا، وبعدها الغرفة تشتغل عادي. لو العنوان غلط، حلّل العرض تاني بالعنوان الصحيح.",
    confirm: "أيوه، ابعت",
    address: "لم تُرسَل: العنوان ده مابيستقبلش ردود. حلّل العرض تاني بعنوان المرسل نفسه.",
    risky: "لم تُرسَل: العرض ده متصنّف عالي الخطورة، وGreen Light مش هيبعت للمرسل.",
    stopped: "لم تُرسَل: صاحب العنوان ده طلب إن Green Light مايبعتلوش إيميلات.",
    waiting: "لم تُرسَل: بعتّ للعنوان ده قبل كده. تقدر تكتب تاني لما يردوا.",
    link: "لم تُرسَل: أول رسالة ماينفعش يكون فيها لينك أو عنوان موقع. امسحه وابعت تاني.",
    limit: "لم تُرسَل: وصلت لحد النهارده، وهو 5 عناوين جديدة. جرّب بكرة.",
    busy: "لم تُرسَل: في رسالة تانية بتتبعت. استنى ثواني وجرّب تاني.",
    unavailable: "لم تُرسَل: الإرسال للعناوين الجديدة مش متاح دلوقتي. جرّب بعد شوية.",
  },
};
