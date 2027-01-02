/**
 * Campaign report (owner-requested, 2026-12-25): /briefs/<id>/report, the
 * tracking-link panel on a collaboration, and the report button on a brief.
 *
 * English and Arabic are written out. French, Spanish and German reuse the
 * English text for now, the same arrangement as worth.ts and invites.ts.
 */
export const campaignEn = {
  campaign: {
    open: "Campaign report",
    title: "Campaign report",
    lead: "Views, clicks and cost for each creator in “{title}”.",
    back: "Back to the brief",
    totals: {
      creators: "Creators",
      views: "Views",
      clicks: "Clicks",
      cost: "Cost",
      cpv: "Cost per view",
    },
    hints: {
      views: "From the posted videos, read from YouTube, TikTok and Twitch.",
      clicks: "People who opened the creators' tracking links, each counted once a day.",
      cost: "What you pay for these creators, including the {fee} Green Light fee.",
      cpv: "Cost ÷ views, for the creators whose views were counted.",
      cpvSome: "Cost ÷ views. Creators with no counted views are left out ({count}).",
    },
    empty: "No creator has agreed to this campaign yet. The report fills in as creators agree and post their videos.",
    creator: {
      posts: "Posted videos",
      noPosts: "No video link posted yet.",
      counted: "{counted} of {total} videos counted",
      link: "Tracking link",
      noLink: "No tracking link yet",
      openCollaboration: "Open collaboration",
    },
    viewStatus: {
      ok: "{views} views",
      unsupported: "Views can't be read for this link yet. Only YouTube, TikTok and Twitch video links are read.",
      not_connected: "The creator hasn't connected this account on Green Light, so its views can't be read.",
      not_found: "The platform didn't return this video. It may be private, deleted, or posted from another account.",
      other_channel: "This video is on a channel other than the creator's connected one, so it isn't counted.",
      unavailable: "The platform couldn't be read just now. It will be tried again next time you open the report.",
    },
    cost: {
      wallet: "Put in escrow from your wallet",
      agreed: "Agreed amount plus the company's 5% fee (the 10% platform fee plus the creator's payment)",
    },
    tracking: {
      title: "Tracking links",
      lead: "Each creator gets their own short link that sends people to your page. They put it in the video description or pinned comment, and Green Light counts who opens it.",
      destination: "Your page (where the links lead)",
      destinationHint: "A full https link, for example your product page.",
      save: "Save page",
      saveTitle: "Send the tracking links to this page?",
      saveBody: "Every creator's link in this campaign will lead here. You can change it later; the creators' links stay the same.",
      saveConfirm: "Save",
      saved: "Saved. Each creator in this campaign now has a tracking link.",
      current: "The links lead to:",
      none: "Add your page to give each creator a tracking link. Until then, clicks can't be counted.",
      noneAdmin: "The company hasn't added its page yet, so there are no tracking links.",
      notSwitchedOn: "Click counting isn't switched on yet. Views and cost below still work.",
    },
    note: "Views are the platforms' own public counts, read again at most every 3 hours. A video is counted only when it comes from the creator's own account. Clicks count each person once a day and leave out link previews and bots.",
    updated: "Report made {time}",
    errors: {
      destination: "Use a full https link, like https://yoursite.com/offer.",
      notSwitchedOn: "Tracking links aren't switched on yet. Try again later.",
    },
    creatorLink: {
      title: "Your tracking link",
      body: "Put this link in your video description or pinned comment. The company sees how many people open it.",
      leadsTo: "It leads to {host}.",
      waiting: "The company hasn't added its page yet, so there's no link yet.",
    },
  },
};

export const campaignAr: typeof campaignEn = {
  campaign: {
    open: "تقرير الحملة",
    title: "تقرير الحملة",
    lead: "المشاهدات والضغطات والتكلفة لكل كريتور في «{title}».",
    back: "ارجع للملخص",
    totals: {
      creators: "الكريتورز",
      views: "المشاهدات",
      clicks: "الضغطات",
      cost: "التكلفة",
      cpv: "تكلفة المشاهدة",
    },
    hints: {
      views: "من الفيديوهات المنشورة، مقرية من YouTube وTikTok وTwitch.",
      clicks: "الناس اللي فتحوا لينكات التتبع بتاعة الكريتورز، وكل واحد بيتحسب مرة في اليوم.",
      cost: "اللي بتدفعه للكريتورز دول، ومعاه رسوم Green Light ‏{fee}.",
      cpv: "التكلفة ÷ المشاهدات، للكريتورز اللي قدرنا نعدّ مشاهداتهم.",
      cpvSome: "التكلفة ÷ المشاهدات. الكريتورز اللي معرفناش نعدّ مشاهداتهم مش محسوبين ({count}).",
    },
    empty: "لسه مفيش كريتور وافق على الحملة دي. التقرير هيتملي لما الكريتورز يوافقوا وينشروا فيديوهاتهم.",
    creator: {
      posts: "الفيديوهات المنشورة",
      noPosts: "لسه مفيش لينك فيديو منشور.",
      counted: "اتعدّ {counted} من {total} فيديو",
      link: "لينك التتبع",
      noLink: "لسه مفيش لينك تتبع",
      openCollaboration: "افتح التعاون",
    },
    viewStatus: {
      ok: "{views} مشاهدة",
      unsupported: "مش بنقدر نقرا مشاهدات اللينك ده لسه. بنقرا لينكات فيديوهات YouTube وTikTok وTwitch بس.",
      not_connected: "الكريتور مربطش الحساب ده على Green Light، فمش بنقدر نقرا مشاهداته.",
      not_found: "المنصة مرجّعتش الفيديو ده. ممكن يكون خاص أو اتمسح أو اتنشر من حساب تاني.",
      other_channel: "الفيديو ده على قناة غير قناة الكريتور المربوطة، فمش محسوب.",
      unavailable: "معرفناش نقرا المنصة دلوقتي. هنجرب تاني المرة الجاية اللي تفتح فيها التقرير.",
    },
    cost: {
      wallet: "اتحجز في الضمان من محفظتك",
      agreed: "المبلغ المتفق عليه + رسوم الشركة 5% (رسوم المنصة 10% + اللي اتدفع لصانع المحتوى)",
    },
    tracking: {
      title: "لينكات التتبع",
      lead: "كل كريتور بياخد لينك قصير خاص بيه بيودّي الناس على صفحتك. بيحطه في وصف الفيديو أو الكومنت المثبت، وGreen Light بيعدّ مين فتحه.",
      destination: "صفحتك (اللينكات هتودّي عليها)",
      destinationHint: "لينك كامل بيبدأ بـ https، زي صفحة المنتج.",
      save: "احفظ الصفحة",
      saveTitle: "تخلي لينكات التتبع تودّي على الصفحة دي؟",
      saveBody: "لينك كل كريتور في الحملة دي هيودّي هنا. تقدر تغيّرها بعدين، ولينكات الكريتورز هتفضل زي ما هي.",
      saveConfirm: "احفظ",
      saved: "اتحفظت. كل كريتور في الحملة دي بقى عنده لينك تتبع.",
      current: "اللينكات بتودّي على:",
      none: "ضيف صفحتك عشان كل كريتور ياخد لينك تتبع. لحد ما تضيفها، الضغطات مش هتتعد.",
      noneAdmin: "الشركة لسه مضافتش صفحتها، فمفيش لينكات تتبع.",
      notSwitchedOn: "عدّ الضغطات لسه مش شغال. المشاهدات والتكلفة تحت شغالين عادي.",
    },
    note: "المشاهدات هي العدد العام من المنصات نفسها، وبنقراها تاني كل 3 ساعات بالكتير. الفيديو بيتحسب بس لو من حساب الكريتور نفسه. الضغطات بتعدّ كل شخص مرة في اليوم، ومش بتحسب معاينات اللينكات والبوتات.",
    updated: "التقرير اتعمل {time}",
    errors: {
      destination: "اكتب لينك كامل بيبدأ بـ https، زي https://yoursite.com/offer.",
      notSwitchedOn: "لينكات التتبع لسه مش شغالة. جرّب بعدين.",
    },
    creatorLink: {
      title: "لينك التتبع بتاعك",
      body: "حط اللينك ده في وصف الفيديو أو الكومنت المثبت. الشركة بتشوف كام واحد فتحه.",
      leadsTo: "بيودّي على {host}.",
      waiting: "الشركة لسه مضافتش صفحتها، فلسه مفيش لينك.",
    },
  },
};
