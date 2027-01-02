/*
 * Green Light landing engine (owner-approved redesign, 2026-12-12).
 * Generated from the approved demo; it binds to the markup in
 * src/components/landing/redesign/markup.ts and returns a cleanup function,
 * so React can mount and unmount it (for example when the language changes).
 * Plain JavaScript on purpose: it is served as a static file, outside the
 * TypeScript build, and touches only the element it is given.
 */
(function(){
"use strict";
function start(HOST, OPTS){
  OPTS=OPTS||{};
  var __alive=true,__subs=[],__obs=[],__mos=[],__timers=new Set();
  const __dummy=()=>document.createElement('div');
  const addEventListener=(t,f,o)=>{window.addEventListener(t,f,o);__subs.push([window,t,f,o])};
  const __docOn=(t,f,o)=>{document.addEventListener(t,f,o);__subs.push([document,t,f,o])};
  const requestAnimationFrame=f=>window.requestAnimationFrame(t=>{if(__alive)f(t)});
  const setTimeout=(f,d)=>{const id=window.setTimeout(()=>{__timers.delete(id);if(__alive)f()},d);__timers.add(id);return id};
  const clearTimeout=id=>{window.clearTimeout(id);__timers.delete(id)};
  const setInterval=(f,d)=>{const id=window.setInterval(()=>{if(__alive)f()},d);__timers.add(id);return id};
  class IntersectionObserver extends window.IntersectionObserver{constructor(a,b){super(a,b);__obs.push(this)}}
  try{

const AR={
nHow:"كيف يعمل",nSignals:"الإشارة",nWho:"صناع المحتوى والشركات",nFaq:"أسئلة",signIn:"تسجيل الدخول",start:"ابدأ الآن",
badge:"سوق رعاية يراجعه فريقنا",h1a:"كل عرض رعاية",h1b:"مُسعَّر ومفحوص",h1c:"قبل أن ترد.",
lead:"Green Light هو مدير أعمالك الشخصي. حوّل العرض، وخلال ثوانٍ تحصل على سعر عادل، وإشارة خضراء أو صفراء أو حمراء، وغرفة خاصة للتفاوض، من غير ما يظهر رقمك أو بريدك أبدًا.",
leadS:"حوّل العرض. واحصل على سعر عادل وإشارة واضحة وغرفة خاصة للتفاوض.",
seeHow:"شاهد كيف تسير الصفقة",tr1:"إحصاءات من واجهات المنصات الرسمية",tr2:"بيانات التواصل مخفية دائمًا",tr3:"كل حساب يراجعه شخص حقيقي",
live:"مساعد الصفقات",replay:"إعادة",mailFrom:"نوفا لمشروبات الطاقة",mailSub:"فيديو مدمج واحد · العرض 900$",now:"الآن",
anLbl:"تحليل المساعد",anTitle:"فيديو يوتيوب مدمج، 60–90 ثانية",sGreen:"ضوء أخضر",sYellow:"تابع بحذر",sRed:"مخاطرة عالية",score:"تقييم الصفقة",
recLbl:"السعر المقترح",offered:"المعروض",fair:"النطاق العادل",f1:"الجمهور مسحوب من واجهة يوتيوب",verified:"موثّق",f2:"عمر نطاق الشركة 6 سنوات",f3:"العرض أقل من سعرك المعتاد بـ31%",f4:"الموجز واضح: فيديو واحد ورابط واحد لمدة 30 يومًا",checked:"مفحوص",
fl1:"رقمك يبقى مخفيًا",sampleNote:"العرض والعلامة والأرقام أعلاه بيانات تجريبية.",
sigEye:"الإشارة",sigH:"نظرة واحدة تخبرك هل تكمل أم لا",sigP:"كل عرض يحصل على واحدة من ثلاث إشارات، ويُرجَّح بحسب مدى توثيق بيانات الجمهور خلفه فعليًا.",
lgH:"ضوء أخضر",lgP:"سعر عادل وشركة حقيقية وأرقام موثّقة. تفاوض وأنت مطمئن.",example:"مثال",lgE:"علامة معروفة تعرض سعرًا قريبًا من نطاقك العادل مقابل فيديو.",
lyH:"تابع بحذر",lyP:"هناك ما يحتاج نظرة ثانية: السعر منخفض، أو الموجز غامض، أو البيانات مُدخلة ذاتيًا فقط.",lyE:"صفقة عالية القيمة وتوزيع الجمهور حسب الدولة مكتوب يدويًا.",
lrH:"مخاطرة عالية",lrP:"علامات احتيال أو صفقة سيئة. نوضح لك السبب بالضبط، لتنسحب بهدوء.",lrE:"نطاق مسجّل الأسبوع الماضي يطلب أن تُدفع خارج المنصة.",
cap:"الصفقة عالية القيمة لا تصل إلى الأخضر أبدًا بأرقام مُدخلة ذاتيًا فقط. من دون بيانات جمهور موثّقة تُقيَّد عند الأصفر، ونقول ذلك بوضوح.",
howEye:"كيف تسير الصفقة",howH:"من البريد إلى صفقة متفق عليها، دون أن تغادر المنصة",howP:"ثلاث خطوات. وأنت المتحكم في كل رد.",
s1t:"حوّل العرض",s1p:"اضبط تحويلًا تلقائيًا واحدًا من بريدك العام إلى عنوانك الخاص في Green Light. كل إيميل من راعٍ يفتح غرفة صفقة تلقائيًا.",from:"من",
s2t:"احصل على سعر وإشارة",s2p:"يقرأ المساعد العرض، ويفحص الشركة، ويقارنه بأرقامك الحقيقية. ترى نطاقًا عادلًا والأسباب وراءه.",low:"منخفض",
s3t:"تفاوض في غرفة خاصة",s3p:"تُحذف أرقام الهواتف والإيميلات والحسابات قبل حفظ الرسالة، فتبقى الصفقة وخصوصيتك في أمان.",chat1:"رائع، لنتحدث. اتصل بي على",chatSys:"أخفت Green Light بيانات التواصل. أكملوا الحديث هنا.",chat2:"بكل سرور. سعري للفيديو المدمج 1,350$.",
whoEye:"مصمم لطرفي الصفقة",whoH:"صناع المحتوى يأخذون حقهم. والشركات تحصل على أرقام تثق فيها.",forC:"لصناع المحتوى",forB:"للشركات",
c1h:"صندوق عروض خاص",c1p:"عنوانك الخاص يلتقط كل إيميل رعاية ويحوّله إلى غرفة صفقة.",c2h:"سعر عادل في كل مرة",c2p:"اعرف كم تطلب قبل أن ترد، بناءً على قناتك أنت.",
c3h:"ملف إعلاني يثبت نفسه",c3p:"الإحصاءات المتزامنة من يوتيوب تظهر موثّقة. لا شيء يُزوَّر بلقطة شاشة.",c4h:"خطة محتوى من أسلوبك",c4p:"أفكار يومية وسكربتات ومقدمات مأخوذة من قناتك، وليست نصائح عامة.",
b1h:"اكتشف صناع محتوى موثّقين",b1p:"فلتر حسب المجال والدولة وبيانات الجمهور الحقيقية من واجهات المنصات.",b2h:"موجزات وقوائم مختصرة",b2p:"انشر موجز حملة، وادعُ صناع المحتوى، واحفظ المفضلين في مكان واحد.",
b3h:"تفاوض واحد ونظيف",b3p:"كل رسالة محفوظة في غرفة الصفقة، من غير قنوات جانبية.",b4h:"الدفع مباشرة",b4p:"الشركة تدفع لـ Green Light رسوم منصة 10% فقط، ثم تدفع لصانع المحتوى مباشرة. Green Light لا يحتفظ بمال الصفقة أبدًا.",
whyEye:"لماذا تستحق الثقة",whyH:"كل رقم يوضّح من أين جاء",w1h:"لا تزوير بلقطات الشاشة",w1p:"الأرقام القادمة من الواجهات الرسمية تظهر موثّقة. وكل ما يُكتب يدويًا يُوسم ذاتي الإبلاغ أينما ظهر.",
selfRep:"ذاتي الإبلاغ",w1a:"مشاهدة شهريًا، من يوتيوب",w1b:"من الجمهور في مصر، كتبها صانع المحتوى",
w2h:"العمولة تبقى محمية",w2p:"تُحذف بيانات التواصل قبل حفظ الرسالة، فلا تنتقل أي صفقة خارج المنصة بهدوء.",
w3h:"كل سعر تصحبه أسبابه",w3p:"كل عرض يحصل على نطاق سعر وإشارة، مع الأسباب مكتوبة بكلام واضح.",w3b:"إشارات",
w4h:"أشخاص يراجعون كل حساب",w4p:"لا يوجد تسجيل مفتوح. فريقنا يراجع كل صانع محتوى وكل شركة قبل إنشاء الحساب، فيبقى السوق نظيفًا.",w4a:"تحقق من الهوية",w4c:"لصناع المحتوى",w4b:"تحقق من الشركة",w4d:"قبل أول عرض",
faqH:"أسئلة يسألها صناع المحتوى",q1:"من يمكنه الانضمام إلى Green Light؟",a1:"صناع المحتوى والشركات يقدمون طلبًا، ويراجع فريقنا كل طلب قبل إنشاء أي حساب. لا يوجد تسجيل مفتوح.",
q2:"هل ستعرف الشركة رقمي أو بريدي؟",a2:"لا. كل رسالة تمر عبر غرفة الصفقة، وتُحذف بيانات التواصل قبل حفظها. وردودك تصل للشركة من عنوان Green Light نفسه.",
q3:"كيف يُحسب السعر المقترح؟",a3:"ينظر المساعد إلى العرض والشركة خلفه وأرقام قناتك أنت. والبيانات الموثّقة لها وزن أكبر من البيانات ذاتية الإبلاغ.",
q4:"ما المنصات المدعومة؟",a4:"يوتيوب مربوط عبر واجهته الرسمية. وتويتش وكيك وتيك توك تُربط بتسجيل الدخول في كل منصة عند تفعيلها، وصفحة الأسعار توضّح ما هو مفعّل اليوم. وإلى أن تُربط المنصة، تُوسم أرقامها ذاتية الإبلاغ.",q5:"كيف يربح Green Light؟",a5:"من رسوم منصة 10% على كل صفقة: 5% على الشركة و5% على صانع المحتوى، وتدفعها الشركة كلها قبل بدء العمل. وتحليل العروض مجاني، والاشتراك يفتح أدوات المحتوى اليومية. ثم تدفع الشركة لصانع المحتوى مباشرة. ولا يحتفظ Green Light بمال الصفقة أبدًا.",a5l:"اعرف كيف يتحرك المال",kywL:"لا يوجد عرض بعد؟ اعرف سعرك العادل بالحاسبة المجانية",
ctaH:"عرضك القادم يستحق رأيًا ثانيًا",ctaP:"قدّم في دقيقتين، وسيتواصل معك فريقنا.",apply:"قدّم طلب انضمام",tour:"جولة في غرفة الصفقة",
addr:"جرين لايت كاتاليست لتكنولوجيا المعلومات · شقة 5، مكتب A1، مبنى 4، عمارات العبور، صلاح سالم، القاهرة، مصر",terms:"شروط الخدمة",privacy:"سياسة الخصوصية",contact:"تواصل معنا",discord:"انضم إلى ديسكورد",
mOverview:"نظرة عامة",mInbox:"صندوق الصفقات",mAnalyzer:"حلّل عرضًا",mProfile:"الملف والمحتوى",mKit:"الملف الإعلاني",mPlan:"خطة المحتوى",mWallet:"المحفظة",mSettings:"الإعدادات",
nora:"نورا كمال",creatorPlan:"صانعة محتوى",searchL:"ابحث في الصفقات",searchP:"ابحث في الصفقات والعلامات والرسائل",
welcome:"أهلًا بعودتك يا نورا",dashSub:"عرضان في انتظار ردك. وكلاهما مُسعَّر ومفحوص.",
k1:"الصفقات المفتوحة",k1d:"2 تحتاج ردك اليوم",k2:"قيمة قيد التفاوض",k2d:"+1,200$ هذا الأسبوع",k3:"متوسط الزيادة عن أول عرض",k3d:"بعد التفاوض",k4:"بيانات الجمهور الموثّقة",k4d:"يوتيوب مربوط",
recent:"آخر الصفقات",viewAll:"عرض الكل",d1:"نوفا لمشروبات الطاقة",d1s:"فيديو مدمج · منذ دقيقتين",rec1:"العادل 1,200–1,450$",stNew:"جديد",
d2:"لومين للعناية بالبشرة",d2s:"3 شورتس · منذ ساعة",rec2:"العادل 2,100–2,600$",stNeg:"قيد التفاوض",d3:"بيكسل جير",d3s:"مراجعة مخصصة · أمس",rec3:"العادل 1,600–1,900$",stAgreed:"متفق عليه",
d4:"أوربت VPN",d4s:"إعلان قبل الفيديو · منذ يومين",rec4:"يطلب الدفع خارج المنصة",sampleData:"بيانات تجريبية للعرض.",
alias:"عنوان عروضك",aliasP:"حوّل إيميلات الرعاة إلى هنا، وكل واحد يصبح غرفة صفقة مُسعَّرة.",
gH:"لاحظ G شيئًا",gP:"عرض لومين يعتمد على توزيع الدول الذي كتبتِه يدويًا. اربطي تحليلات يوتيوب ليصل إلى الإشارة الخضراء.",gB:"أرني",planH:"خطة هذا الأسبوع",
tInbox:"الصفقات",tAnalyze:"تحليل",tMore:"المزيد",
advice:"اطلبي 1,350$. الشركة موثوقة ومشاهداتك الموثّقة تدعم السعر، لكن العرض الأول أقل من سعرك المعتاد بـ31%.",
whyH2:"لماذا هذه الإشارة",intelH:"عن المُرسِل",i1:"عمر النطاق",i1v:"6 سنوات",i2:"درجة الثقة",i3:"تاريخك معه",i3v:"أول صفقة",
masked:"دردشة مقنّعة · بيانات تواصلك مخفية",maskedS:"دردشة مقنّعة",sys1:"وصل العرض بالإيميل وفُتح كغرفة صفقة.",c1:"أهلًا نورا، نحب نعمل فيديو مدمج واحد لمشروبنا الجديد الخالي من السكر. الميزانية 900$.",
draftH:"رد مقترح · ينتظر موافقتك",draftS:"رد مقترح",draftP:"شكرًا إنكم فكرتوا فيّا! سعري لفيديو مدمج من 60 لـ90 ثانية هو 1,350$، ويشمل رابطًا في الوصف لمدة 30 يومًا. ويسعدني أشارككم إحصاءاتي الموثّقة.",
useDraft:"استخدم هذا الرد",edit:"تعديل",msgL:"رسالة",msgP:"اكتب رسالة…",
mobEye:"الهاتف أولًا",mobH:"مصمم للهاتف، حيث يقرأ صناع المحتوى عروضهم",mobP:"نص أساسي بحجم 16 بكسل، وأزرار لمس 48 بكسل، وإجراء رئيسي واحد ثابت في متناول الإبهام. هذه الشاشات قابلة للتمرير.",
ph1:"الصفحة الرئيسية على الهاتف",ph1p:"الهيدر يكفي على عرض 360 بكسل، والمنتج ظاهر قبل أول تمرير.",
sgSum:"الملخص",sgChat:"الدردشة",sgCo:"الشركة",counter:"اطلبي",sendCounter:"أرسل العرض المقابل",
ph2:"شاشة الصفقة",ph2p:"الإجابة أولًا: الإشارة والسعر والرقم الذي تطلبه. والأسباب بعدها، بخط كبير.",
ph3:"الدردشة المقنّعة",ph3p:"رقم الهاتف يختفي لحظة كتابته، والسبب يظهر بكلام واضح.",
nEye:"ملاحظات التصميم للمراجعة",nH:"ما الذي تغيّر، ولماذا، وكيف يصل إلى الموقع الحقيقي بأمان",nP:"الديمو يحافظ على لوجو Green Light واللون الأخضر والخط، ويغيّر طريقة شرح الموقع لنفسه. ولا شيء هنا يمس الموقع الحالي.",
n1h:"أهم التغييرات",n1a:"إظهار المنتج في أول شاشة.",n1ab:"الواجهة الأولى تعرض عرضًا حقيقيًا يُسعَّر ويُقيَّم، بدل النص فقط.",
n1b:"جعل الإشارة هي قلب الهوية.",n1bb:"الأخضر والأصفر والأحمر مشروحة بأمثلة، ومعها قاعدة التقييد عند الأصفر.",
n1c:"واجهات حقيقية بدل الخطوط الوهمية.",n1cb:"كل خطوة تعرض الإيميل الفعلي والسعر والدردشة المقنّعة.",
n1d:"مخاطبة الجمهورين.",n1db:"تبديل بين صناع المحتوى والشركات، وأسئلة يسألها الناس فعلًا.",
n1e:"إصلاح تجربة الهاتف.",n1eb:"الهيدر يكفي على 360 بكسل، والنص 16 بكسل، والأزرار 48 بكسل، وإجراء رئيسي ثابت.",
n2h:"ماذا تقول الأبحاث",n2a:"الناس تحكم على شكل الموقع في 17 إلى 50 مللي ثانية، وتفضّل التصميم البسيط المألوف. لذلك تبقى الصفحة هادئة ومألوفة مع صورة قوية واحدة.",
n2b:"استجابة الواجهة تعمل أفضل بين 100 و300 مللي ثانية، وعند 500 تبدو بطيئة. والأزرار والتبويبات والقوائم هنا تلتزم بذلك. أما الحركة الأطول فمحفوظة للحظات القصة، مثل انتقال G بين الأقسام.",
n2c:"خيارات أقل تعني قرارًا أسرع (قانون هيك)، والأزرار الأكبر والأقرب أسهل في الضغط (قانون فيتس). إجراء رئيسي واحد في كل شاشة.",
n2d:"أهداف لمس لا تقل عن 44 إلى 48 نقطة، كما توصي أبل وجوجل.",srcL:"المصادر:",
n3h:"قيم التصميم",tsT:"عنوان بطاقة",tsB:"نص أساسي في كل الشاشات",n4h:"قواعد الحركة",mtW:"العنصر",mtD:"المدة",
mt1:"ضغط زر، تبديل، مرور",mt2:"تبويبات، قوائم، أسئلة",mt3:"ظهور الأقسام مع التمرير",mt4:"مؤشر العدّاد",
mtE:"منحنى حركة واحد في كل مكان، وتتوقف كل الحركة لمن يفعّل تقليل الحركة على جهازه.",
n5h:"خطة الإطلاق المقترحة بعد الموافقة",r1:"القيم أولًا",r1p:"ننقل الألوان والخط وقيم الحركة إلى ملف globals.css الحالي، فتتحدث كل الصفحات من مكان واحد.",
r2:"العمل على فرع منفصل",r2p:"ننقل الصفحة الرئيسية ثم لوحة التحكم وغرفة الصفقة كمكوّنات React مع Framer Motion، الموجودة في الموقع أصلًا.",
r3:"رابط معاينة، وليس الموقع الحقيقي",r3p:"كل تغيير له رابط معاينة على Vercel نختبره بالعربي والإنجليزي، فاتح وداكن، موبايل وكمبيوتر.",
r4:"تشغيل تدريجي بمفتاح",r4p:"نفعّل التصميم الجديد للفريق أولًا، ثم لعدد قليل من المستخدمين، ثم للجميع، كما فعلت Linear. ومفتاح واحد يرجعه.",
themeL:"فاتح / داكن",demo:"ديمو",vLanding:"الرئيسية",vDash:"لوحة التحكم",vDeal:"غرفة الصفقة",vMobile:"على الهاتف",vNotes:"ملاحظات التصميم",
copied:"تم نسخ العنوان",usedDraft:"تمت إضافة الرد إلى الرسالة",sent:"هذا ديمو، لم تُرسَل أي رسالة"
};
const EN={copied:"Address copied",usedDraft:"Reply added to the message box",sent:"This is a demo, nothing was sent"};
const root=document.documentElement;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const $=(s,c=HOST)=>(c&&c.querySelector(s))||__dummy();
const $$=(s,c=HOST)=>c?[...c.querySelectorAll(s)]:[];
const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};

/* language */
for(const el of $$('[data-t]'))el.dataset.en=el.textContent;
for(const el of $$('[data-tp]'))el.dataset.enp=el.placeholder;
let lang=OPTS.lang==='ar'?'ar':'en';
function tr(k){return lang==='ar'?(AR[k]||''):(EN[k]||'')}
function setLang(l){
  lang=l;
  for(const el of $$('[data-t]')){const v=l==='ar'?AR[el.dataset.t]:el.dataset.en;if(v)el.textContent=v}
  for(const el of $$('[data-tp]')){el.placeholder=l==='ar'?(AR[el.dataset.tp]||el.dataset.enp):el.dataset.enp}
  for(const el of $$('.js-langlbl'))el.textContent=l==='ar'?'EN':'ع';
  for(const b of $$('.js-lang'))b.setAttribute('aria-label',l==='ar'?'Switch to English':'التبديل إلى العربية');
  buildWeek();movePill();if(typeof splitH==='function'){splitH();buildPlTabs();showPl(plCur);paintComposer();$('#pgOut').hidden=true;dispatchEvent(new Event('g-lang'))}
}
for(const b of $$('.js-lang'))b.addEventListener('click',()=>setLang(lang==='ar'?'en':'ar'));

/* theme */
function curTheme(){return root.classList.contains('dark')?'dark':'light'}
function paintThemeIcons(){const d=curTheme()==='dark';for(const b of $$('.js-theme use'))b.setAttribute('href',d?'#i-sun':'#i-moon')}

for(const b of $$('.js-theme'))b.addEventListener('click',()=>{const n=curTheme()==='dark'?'light':'dark';root.dataset.theme=n;store.set('gl-theme',n);paintThemeIcons();showPl(plCur)});
paintThemeIcons();

/* toast */
const toast=$('#toast');let tt;
function say(k){toast.textContent=tr(k);toast.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>toast.classList.remove('show'),2200)}

/* reveal */
const revealObs=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){e.target.classList.add('in');revealObs.unobserve(e.target)}},{threshold:.12,rootMargin:'0px 0px -6% 0px'});
function arm(view){for(const el of $$('.rv:not(.in), .light:not(.in)',view))revealObs.observe(el)}

/* count up */
function countUp(el){const to=+el.dataset.to,pre=el.dataset.pre||'',suf=el.dataset.suf||'';if(reduce){el.textContent=pre+to.toLocaleString('en-US')+suf;return}
  const t0=performance.now(),d=900;const step=t=>{const p=Math.min(1,Math.max(0,(t-t0)/d)),e=1-(1-p)**3;el.textContent=pre+Math.round(to*e).toLocaleString('en-US')+suf;if(p<1)requestAnimationFrame(step)};requestAnimationFrame(step)}
function tween(el,to,pre,d){if(reduce){el.textContent=pre+to.toLocaleString('en-US');return}const t0=performance.now();const s=t=>{const p=Math.min(1,Math.max(0,(t-t0)/d)),e=1-(1-p)**3;el.textContent=pre+Math.round(to*e).toLocaleString('en-US');if(p<1)requestAnimationFrame(s)};requestAnimationFrame(s)}
function needle(g){const v=+g.dataset.v;const a=-90+v*1.8;$('.needle',g).style.transform='rotate('+a+'deg)';tween($('.js-score',g),v,'',1100)}

/* nav shadow */
const nav=$('#nav');addEventListener('scroll',()=>nav.classList.toggle('scrolled',scrollY>20),{passive:true});

/* steps */
const steps=$$('.step'),railBtns=$$('.rail button');
const stepObs=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){const i=steps.indexOf(e.target);e.target.classList.add('on');railBtns.forEach((b,j)=>b.classList.toggle('on',j===i))}},{rootMargin:'-35% 0px -40% 0px'});
steps.forEach(s=>stepObs.observe(s));
railBtns.forEach(b=>b.addEventListener('click',()=>steps[+b.dataset.go].scrollIntoView({behavior:reduce?'auto':'smooth',block:'center'})));

/* audience tabs */
const tabs=$$('.tabs button'),pill=$('.tabs .pill');
function movePill(){const on=tabs.find(t=>t.getAttribute('aria-selected')==='true');if(!on)return;pill.style.width=on.offsetWidth+'px';pill.style.transform='translateX('+on.offsetLeft+'px)'}
tabs.forEach(t=>t.addEventListener('click',()=>{tabs.forEach(x=>{const s=x===t;x.setAttribute('aria-selected',s);const p=$('#'+x.getAttribute('aria-controls'));p.hidden=!s;p.classList.toggle('show',s)});movePill()}));
$('.tabs').addEventListener('keydown',e=>{if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;const i=tabs.findIndex(t=>t.getAttribute('aria-selected')==='true');const n=tabs[(i+1)%tabs.length];n.click();n.focus()});
addEventListener('resize',movePill);

/* faq */
for(const q of $$('.qa')){const b=$('button',q);b.addEventListener('click',()=>{const o=q.hasAttribute('data-open');q.toggleAttribute('data-open',!o);b.setAttribute('aria-expanded',!o)})}

/* sheet */
const sheet=$('#sheet');const mb=$('.js-menu');
function openSheet(){sheet.classList.add('open');sheet.setAttribute('aria-hidden','false');mb.setAttribute('aria-expanded','true');requestAnimationFrame(()=>sheet.classList.add('show'));$('.js-close',$('.sheet-p')).focus()}
function closeSheet(){sheet.classList.remove('show');mb.setAttribute('aria-expanded','false');sheet.setAttribute('aria-hidden','true');setTimeout(()=>sheet.classList.remove('open'),260)}
mb.addEventListener('click',openSheet);
for(const c of $$('.js-close',sheet))c.addEventListener('click',closeSheet);
sheet.addEventListener('keydown',e=>{if(e.key==='Escape'){closeSheet();mb.focus()}});

/* copy */
$('.js-copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('.js-alias').textContent.trim())}catch(e){}say('copied')});
$('.js-use').addEventListener('click',()=>{$('#msg').value=$('[data-t=draftP]',$('#chat')).textContent;$('#msg').focus();say('usedDraft')});
$('.js-form').addEventListener('submit',e=>{e.preventDefault();say('sent')});
for(const s of $$('.js-seg'))s.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;$$('button',s).forEach(x=>x.classList.toggle('on',x===b))});

/* week */
function buildWeek(){const w=$('#week');if(!w)return;const ar=['سبت','أحد','إثنين','ثلاثاء','أربعاء','خميس','جمعة'],en=['Sat','Sun','Mon','Tue','Wed','Thu','Fri'];const has=[1,3,4];const today=new Date();const dow=(today.getDay()+1)%7;const start=new Date(today);start.setDate(today.getDate()-dow);
  w.innerHTML=Array.from({length:7},(_,i)=>{const d=new Date(start);d.setDate(start.getDate()+i);return '<div class="day'+(has.includes(i)?' has':'')+(i===dow?' today':'')+'">'+(lang==='ar'?ar[i]:en[i])+'<b>'+d.getDate()+'</b></div>'}).join('')}

/* deal view animations */
function playDeal(){setTimeout(()=>paintDraft(true),reduce?0:900);const v=$('#v-deal');const g=$('.gauge',v);$('.needle',g).style.transform='';$('.js-score',g).textContent='0';v.classList.remove('red-on');$$('.bar',v).forEach(b=>b.classList.remove('in'));$$('.facts',v).forEach(f=>f.classList.remove('in'));
  setTimeout(()=>{needle(g);$$('.bar',v).forEach(b=>b.classList.add('in'));$$('.facts',v).forEach(f=>f.classList.add('in'))},reduce?0:350);
  setTimeout(()=>v.classList.add('red-on'),reduce?0:1600)}
function playDash(){for(const el of $$('#v-dashboard .js-count'))countUp(el)}


/* ===== v2 additions ===== */
const AR2={
nTry:"جرّبه",nConnect:"المنصات",tryOwn:"جرّبه على عرضك",haveAcct:"عندك حساب؟",
pgEye:"جرّب المساعد",pgH:"الصق عرضًا، واعرف قيمته الحقيقية",pgP1:"ضع إيميل راعٍ أو رسالة. وخلال ثوانٍ تحصل على إشارة ونطاق سعر عادل والأسباب، ويختفي أي رقم هاتف أو إيميل كما يحدث في غرفة الصفقة.",
pgL:"إيميل الراعي أو رسالته",pgPh:"أهلًا! حابين نتعاون معاك في…",pgTry:"أو جرّب مثالًا:",pgS1:"عرض عادل",pgS2:"عرض منخفض",pgS3:"عرض مريب",pgRun:"حلّل العرض",
pgNote:"ديمو: قواعد بسيطة تعمل داخل متصفحك، ولا يُحفظ أو يُرسل شيء مما تلصقه. المساعد الحقيقي يعمل على خوادمنا.",
o1h:"بيكسل جير، مراجعة مخصصة",o1a:"السعر داخل نطاقك العادل",o1b:"الجمهور موثّق عبر واجهة يوتيوب",o1c:"شركة معروفة وموجز واضح",
o2h:"لومين للعناية بالبشرة، 3 شورتس",o2a:"سعر عادل لثلاثة شورتس",o2b:"توزيع الجمهور حسب الدولة مكتوب يدويًا",
o3h:"أوربت VPN، إعلان قبل الفيديو",o3k:"عمر النطاق",o3v:"9 أيام",o3a:"يطلب أن يدفع لك خارج المنصة",o3b:"يضغط عليك لتقرر اليوم",
cnEye:"منصاتك",cnH:"اربط المنصات التي تصنع عليها، ونقرأ الأرقام من مصدرها",cnP:"كل منصة تربطها تضيف أرقامها الحقيقية إلى ملفك الإعلاني. وما لا تستطيع المنصة تأكيده بعد يبقى موسومًا بوضوح.",
tm:"أسماء المنصات وشعاراتها ملك لأصحابها، وتظهر هنا فقط لتوضيح الحسابات التي يمكن ربطها. الأرقام بيانات تجريبية.",
askG:"اسأل G",askPh:"اسأل G عن صفقاتك…",askFoot:"G يجهّز ولا يرسل. كل رسالة تنتظر موافقتك.",askEsc:"Esc للإغلاق",
cpL:"سعرك المقابل",cpIn:"داخل نطاقك العادل",cpLow:"أقل من نطاقك العادل",cpHigh:"أعلى من النطاق: توقّع تفاوضًا",cpFair:"النطاق العادل 1,200–1,450$",
notConn:"هذا ديمو، لم يُربط أي حساب",
x1h:"الجديد في هذه الجولة",x1a:"صفحة أهدأ.",x1ab:"خلفيتان فقط، والأخضر والأصفر والأحمر محفوظة لإشارة الصفقة. حركة واحدة في كل مرة، والحركات المتكررة تتوقف بعد عرضها.",x1b:"قصة أقصر.",x1bb:"الإشارة أصبحت جزءًا من القصة، والقصة تأخذ حوالي ثلاث شاشات مع زر لتخطيها. وعلى الهاتف تظهر كبطاقات بدل مشهد مثبّت.",x1c:"G بخمس حالات.",x1cb:"راحة ونظر وتفكير وتفاعل بلون الإشارة وكلام. يرحب بك ويشرح القصة ويتفاعل مع عرضك، ويسكت باقي الوقت.",x1d:"رفيق في الركن.",x1db:"بعد البداية ينتقل G إلى الركن. اضغط عليه لتختار سؤالًا جاهزًا، واستخدم زر الصوت لإسكاته.",x1e:"المنصات بألواننا.",x1eb:"كل منصة لونها على شعارها فقط. ومشهدها المتحرك يعمل داخل شاشة داكنة ويتوقف عند الابتعاد عنه.",x1f:"مبني على إمكانيات المتصفح.",x1fb:"الظهور مع التمرير يستخدم أنيميشن التمرير المدمج في المتصفحات الحديثة، فهو ناعم وخفيف، وكل شيء يثبت لمن يفعّل تقليل الحركة."
};
Object.assign(AR,AR2);
Object.assign(EN,{notConn:"This is a demo, no account was connected",cpIn:"Inside your fair range",cpLow:"Below your fair range",cpHigh:"Above the range: expect pushback"});

Object.assign(AR,{
stH:"تابع عرضًا واحدًا من البريد حتى الاتفاق",e0:"وصل العرض",e1:"G يقرؤه",e2:"فحص الشركة",e3:"تحديد السعر العادل",e4:"إخفاء بيانات التواصل",e5:"تم الاتفاق",
stNew:"جديد",ch1:"فيديو واحد · 60–90 ث",ch2:"رابط واحد · 30 يومًا",dealS:"تم الاتفاق داخل غرفة الصفقة، والدفع لصانع المحتوى مباشرة.",
ytSub:"اشترك",ytViews:"مشاهدة",ttAvg:"متوسط المشاهدات للفيديو",
gHi:"أهلًا، أنا G. انزل معي، وسأريك كيف أفحص أي عرض قبل أن ترد.",gAsk:"اضغط عليّ واسألني عن أي صفقة.",gTry:"الصق أي عرض هنا، وسأقول لك رأيي بصراحة.",
gB0:"وصل عرض جديد من نوفا. دعني أقرؤه.",gB1:"900$ لفيديو مدمج واحد، مع رابط لمدة 30 يومًا.",gB2:"الشركة حقيقية، وعمر نطاقها 6 سنوات. علامة جيدة.",
gB3:"لكن السعر أقل من قيمتك بـ31%. اطلب 1,350$.",gB4:"طلب رقمك؟ أخفيته. أكملوا الحديث هنا.",gB5:"اتفقتم على 1,300$. مبروك!",
gSg:"سعر عادل وأرقام موثّقة. تقدّم وأنت مطمئن.",gSy:"السعر جيد، لكن أرقام الجمهور مكتوبة يدويًا، لذلك أوقفته عند الأصفر.",gSr:"يطلب الدفع خارج المنصة، وعمر نطاقه 9 أيام. ابتعد عنه.",
gPlyt:"يوتيوب مربوط رسميًا، فأرقامك تظهر موثّقة.",gPlig:"أرقام إنستجرام تكتبها بنفسك حاليًا، وأوسمها ذاتية الإبلاغ.",gPltt:"أرقام تيك توك تكتبها بنفسك حاليًا، وأوسمها ذاتية الإبلاغ.",
gPltw:"أرقام تويتش تكتبها بنفسك حاليًا، وأوسمها ذاتية الإبلاغ.",gPlkk:"أرقام كيك تكتبها بنفسك حاليًا، وأوسمها ذاتية الإبلاغ.",
gCta:"جاهز؟ عرضك القادم عليّ.",gPgG:"عرض نظيف وسعر عادل. أنا مطمئن له.",gPgY:"فيه شيء يحتاج نظرة ثانية. الأسباب مكتوبة تحت.",gPgR:"لا تكمل. فيه علامات احتيال واضحة."
});
Object.assign(EN,{
gHi:"Hi, I'm G. Scroll with me and I'll show you how I check an offer before you reply.",gAsk:"Tap me and ask about any deal.",gTry:"Paste any offer here and I'll tell you honestly what I think.",
gB0:"A new offer from Nova just landed. Let me read it.",gB1:"$900 for one integrated video, with a link for 30 days.",gB2:"The company is real and its domain is 6 years old. Good sign.",
gB3:"But that's 31% under your worth. Ask for $1,350.",gB4:"They asked for your number? I hid it. Keep talking here.",gB5:"You agreed on $1,300. Congratulations!",
gSg:"Fair price, verified numbers. Go ahead with confidence.",gSy:"The price is fine, but the audience numbers were typed by hand, so I capped it at yellow.",gSr:"It wants to pay you off the platform, and the domain is 9 days old. Walk away.",
gPlyt:"YouTube is officially connected, so your numbers show as verified.",gPlig:"You type your Instagram numbers yourself for now, and I label them self-reported.",gPltt:"You type your TikTok numbers yourself for now, and I label them self-reported.",
gPltw:"You type your Twitch numbers yourself for now, and I label them self-reported.",gPlkk:"You type your Kick numbers yourself for now, and I label them self-reported.",
gCta:"Ready? Your next offer is on me.",gPgG:"Clean offer, fair price. I'm comfortable with this one.",gPgY:"Something here needs a second look. The reasons are below.",gPgR:"Don't go ahead. There are clear signs of a scam."
});
Object.assign(AR,{e6:"الإشارة: أخضر",skip:"تخطَّ القصة",capS:"الصفقة الكبيرة بأرقام مكتوبة يدويًا تقف عند الأصفر. والأحمر معناه ابتعد.",gB6:"سعر عادل وشركة حقيقية وأرقام موثّقة: ضوء أخضر.",
gHello:"أهلًا! أنا G، مساعد صفقاتك. اختر سؤالًا، أو جرّبني على عرض حقيقي.",gChatSub:"إجابات جاهزة للديمو",gq1:"ما معنى الإشارة؟",gq2:"كيف تحسب السعر؟",gq3:"هل ترى الشركة رقمي؟",gq4:"من يمكنه الانضمام؟",gq5:"جرّبني على عرض",ytSearch:"بحث",ytSubs:"مشترك",ytDays:"منذ يومين",igPosts:"منشور",igFollowers:"متابِع",igFollowing:"متابَع",igEdit:"تعديل الملف",igShare:"مشاركة الملف",igLiked:"أُعجب بالريل",ttFollowing:"متابَعون",ttForYou:"لك",twRanked:"تصنيفي",twFollow:"متابعة",streamChat:"دردشة البث",chatTitle:"الدردشة",chatPh:"أرسل رسالة",chatBtn:"دردشة",kkSquad:"ليلة الفريق",gDwho:"المنصة للمبدعين والشركات، وكل حساب يراجعه شخص من فريقنا.",gDbento:"كل صفقة لها غرفة خاصة، والأرقام تُقرأ من مصدرها.",gDfaq:"عندك سؤال؟ اضغط عليّ وأجاوبك.",gA1:"أخضر يعني عرض آمن وسعره عادل. أصفر يعني راجعه قبل ما توافق، زي أرقام مكتوبة باليد أو سعر أقل من المعتاد. أحمر يعني ابتعد، زي شركة مش موجودة أو طلب دفع منك."});
Object.assign(EN,{gB6:"Fair price, real company, verified numbers: green light.",gHello:"Hi! I'm G, your deal co-pilot. Pick a question, or try me on a real offer.",gq1:"What does the signal mean?",gq2:"How do you work out the price?",gq3:"Will a company see my number?",gq4:"Who can join?",gq5:"Try me on an offer",gDwho:"For creators and companies, and a person on our team reviews every account.",gDbento:"Every deal gets its own room, and the numbers come from the source.",gDfaq:"Got a question? Tap me and I will answer.",gA1:"Green means a safe offer at a fair price. Yellow means check it before you agree, like typed-in numbers or a low price. Red means walk away, like a company that does not exist or a request for money from you."});
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fine=matchMedia('(pointer:fine)').matches;
window.GLAPP={get lang(){return lang},AR,EN,openAsk:()=>ckOpen(),isDark:()=>curTheme()==='dark'};

/* --- tone --- */
let toneNow='';
function setTone(hex){if(!hex||hex===toneNow)return;toneNow=hex;root.style.setProperty('--tone',hex);dispatchEvent(new CustomEvent('tone',{detail:hex}))}
let toneRaf=0;
function syncTone(){toneRaf=0;const v=$('.view.on');if(!v||v.id!=='v-landing'){setTone('#62E823');return}
  const mid=innerHeight*.5;let pick=null;for(const s of $$('[data-tone]',v)){if(s.tagName==='BUTTON')continue;const r=s.getBoundingClientRect();if(r.top<=mid&&r.bottom>=mid){pick=s}}
  if(pick)setTone(pick.dataset.tone)}
function queueTone(){if(!toneRaf)toneRaf=requestAnimationFrame(syncTone)}
addEventListener('scroll',queueTone,{passive:true});addEventListener('resize',queueTone);

/* --- split headline --- */
// The headline appears whole: a word-by-word reveal hid it for the first
// seconds on a phone and read as a template effect. Kept as a function so
// setLang's rebuild check still runs.
function splitH(){}

/* --- playground --- */
const SAMPLES={
 en:["Hi Nora, we're Pixel Gear. We'd love a dedicated 60–90 second review of our new headset on your channel. Budget is $1,350, with one link in the description for 30 days. Brief attached.",
     "Hey! Love your content. We can offer $600 for an integrated video plus 3 stories. Reach me at mark@brandmail.co or +20 101 234 5678 so we can move fast.",
     "URGENT: $3,000 for a pre-roll, today only. We pay in crypto outside the platform. Message me on WhatsApp +1 555 010 9999 and send your login code so we can verify the channel."],
 ar:["أهلًا نورا، إحنا بيكسل جير. حابين نعمل مراجعة مخصصة من 60 لـ90 ثانية لسماعتنا الجديدة على قناتك. الميزانية 1,350$، ورابط واحد في الوصف لمدة 30 يومًا. الموجز مرفق.",
     "أهلًا! بنحب محتواك جدًا. نقدر نعرض 600$ لفيديو مدمج و3 ستوريز. كلمني على mark@brandmail.co أو ‎+20 101 234 5678 علشان نخلّص بسرعة.",
     "عاجل: 3,000$ لإعلان قبل الفيديو، النهاردة بس. هندفع كريبتو خارج المنصة. ابعتلي واتساب على ‎+1 555 010 9999 وابعت كود الدخول بتاعك علشان نتأكد من القناة."]
};
const PG={
 en:{s1:"Reading the offer",s2:"Checking what the sender asks for",s3:"Comparing with your numbers",s4:"Hiding contact details",
   g:"Green light",y:"Proceed with care",r:"High risk",offered:"Offered",fair:"Fair range for your channel",none:"No price in the offer",
   inR:"Price sits inside your fair range",low:p=>"Offer is "+p+"% below your fair range",high:"Unusually high for this format, check the brand first",
   noP:"No budget mentioned, ask for one before you reply",clean:"No red flags in the wording",masked:n=>n+" contact detail"+(n>1?"s":"")+" hidden",
   flags:{off:"Asks to pay outside the platform",crypto:"Wants to pay in crypto or gift cards",chat:"Pushes the talk to WhatsApp or Telegram",cred:"Asks for a password or login code",rush:"Pressures you to decide right now"},
   preview:"What the brand will see from you, and what you see from them",empty:"Paste an offer first, or try a sample."},
 ar:{s1:"قراءة العرض",s2:"فحص ما يطلبه المُرسِل",s3:"المقارنة بأرقامك",s4:"إخفاء بيانات التواصل",
   g:"ضوء أخضر",y:"تابع بحذر",r:"مخاطرة عالية",offered:"المعروض",fair:"النطاق العادل لقناتك",none:"لا يوجد سعر في العرض",
   inR:"السعر داخل نطاقك العادل",low:p=>"العرض أقل من نطاقك العادل بـ"+p+"%",high:"مرتفع بشكل غير معتاد لهذا النوع، افحص الشركة أولًا",
   noP:"لم تُذكر ميزانية، اطلبها قبل أن ترد",clean:"لا توجد علامات تحذير في الصياغة",masked:n=>"تم إخفاء "+n+" من بيانات التواصل",
   flags:{off:"يطلب الدفع خارج المنصة",crypto:"يريد الدفع بالكريبتو أو كروت الهدايا",chat:"يدفع الحديث إلى واتساب أو تليجرام",cred:"يطلب كلمة سر أو كود دخول",rush:"يضغط عليك لتقرر الآن"},
   preview:"النص بعد إخفاء بيانات التواصل",empty:"الصق عرضًا أولًا، أو جرّب مثالًا."}
};
const FLAGS={off:/(outside|off)[- ]?(the )?platform|خارج المنصة|برا المنصة/i,crypto:/crypto|bitcoin|btc|usdt|gift ?card|كريبتو|بيتكوين|كروت هدايا/i,
 chat:/whats ?app|telegram|واتس|تليجرام|تيليجرام/i,cred:/password|login code|verification code|otp|كلمة (السر|المرور)|باسورد|كود (الدخول|التحقق)/i,
 rush:/urgent|asap|today only|right now|within \d+ ?(hours?|minutes?)|عاجل|النهاردة بس|اليوم فقط|حالًا|فورًا|مستعجل/i};
const FAIR=[1200,1450];
function analyze(t){
  const norm=t.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  const amts=[];norm.replace(/\$\s?(\d[\d,]*)|(\d[\d,]*)\s?(\$|usd|dollars?|دولار)/gi,(m,a,b)=>{const v=+(a||b).replace(/,/g,'');if(v>=50)amts.push(v)});
  const amount=amts.length?Math.max(...amts):null;
  const hit=Object.keys(FLAGS).filter(k=>FLAGS[k].test(norm));
  let n=0;const safe=esc(t).replace(/[\w.+-]+@[\w-]+\.[\w.-]+|\+?‎?\+?\d[\d \-]{7,}\d/g,()=>{n++;return '<mark>•••• ••••</mark>'});
  let sig='g';const why=[];
  if(hit.length){sig='r';hit.forEach(k=>why.push(['r',k]))}
  if(amount==null){if(sig==='g')sig='y';why.push(['y','noP'])}
  else if(amount<FAIR[0]*.9){if(sig==='g')sig='y';why.push(['y','low',Math.round((1-amount/FAIR[0])*100)])}
  else if(amount>FAIR[1]*1.8){if(sig==='g')sig='y';why.push(['y','high'])}
  else why.push(['g','inR']);
  if(!hit.length)why.push(['g','clean']);
  if(n)why.push(['g','masked',n]);
  return{sig,amount,why,safe,n}
}
const SIGC={g:'#62E823',y:'#EAB308',r:'#E5484D'};
let pgBusy=false,pgTimers=[];
function runPg(){const ta=$('#offer'),out=$('#pgOut'),st=$('#pgSteps'),res=$('#pgRes');const L=PG[lang];
  const t=ta.value.trim();if(!t){ta.focus();toast.textContent=L.empty;toast.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>toast.classList.remove('show'),2200);return}
  pgTimers.forEach(clearTimeout);pgTimers=[];out.hidden=false;dispatchEvent(new CustomEvent('g-think',{detail:{ms:reduce?0:2000}}));st.innerHTML='';res.innerHTML='';
  const a=analyze(t);const steps=[L.s1,L.s2,L.s3,L.s4];const gap=reduce?0:420;
  steps.forEach((s,i)=>pgTimers.push(setTimeout(()=>{const prev=st.lastElementChild;if(prev)prev.classList.add('done');
    const d=document.createElement('div');d.innerHTML='<span class="spin"></span><span>'+esc(s)+'</span>';st.append(d)},i*gap)));
  pgTimers.push(setTimeout(()=>{const last=st.lastElementChild;if(last)last.classList.add('done');
    const sc={g:'sig-g',y:'sig-y',r:'sig-r'}[a.sig];
    const items=a.why.map((w,i)=>{const txt=w[0]==='r'?L.flags[w[1]]:(typeof L[w[1]]==='function'?L[w[1]](w[2]):L[w[1]]);
      const ck=w[0]==='g'?'<span class="ck"><svg class="ico"><use href="#i-check"/></svg></span>':'<span class="ck '+(w[0]==='r'?'r':'w')+'"><svg class="ico"><use href="#i-alert"/></svg></span>';
      return '<li style="--d:'+i+'">'+ck+'<span>'+esc(txt)+'</span></li>'}).join('');
    res.innerHTML='<div class="res-top"><span class="sig '+sc+'"><span class="dot"></span><span>'+L[a.sig]+'</span></span>'+
      '<div><small class="sample">'+(a.amount==null?L.none:L.offered+' <b class="num">$'+a.amount.toLocaleString('en-US')+'</b>')+'</small><div class="price num">$1,200 – $1,450</div><small class="sample">'+L.fair+'</small></div></div>'+
      '<ul class="res-list fl">'+items+'</ul>'+(a.n?'<div class="masked">'+a.safe+'</div>':'');
    const sec=$('#try');sec.dataset.tone=SIGC[a.sig];queueTone();dispatchEvent(new CustomEvent('g-say',{detail:{key:{g:'gPgG',y:'gPgY',r:'gPgR'}[a.sig],mood:{g:'happy',y:'think',r:'alert'}[a.sig],color:SIGC[a.sig],hold:7000,react:a.sig}}));
  },steps.length*gap+(reduce?0:200)));
}
$('#runPg').addEventListener('click',runPg);
for(const b of $$('.js-sample'))b.addEventListener('click',()=>{$('#offer').value=SAMPLES[lang][+b.dataset.s];runPg()});

/* --- pinned signal --- */
const pin=$('#signals');let pinIdx=-1;
function pinTick(){if(!pin||!pin.isConnected||!$('#v-landing').classList.contains('on'))return;const r=pin.getBoundingClientRect();const total=r.height-innerHeight;
  const p=total>0?Math.min(1,Math.max(0,-r.top/total)):0;const i=p<.34?0:p<.67?1:2;
  if(i!==pinIdx){pinIdx=i;const cs=$$('.oc',pin);cs.forEach((c,j)=>{c.classList.toggle('on',j===i);c.classList.toggle('past',j<i)});
    $$('.pdots i',pin).forEach((d,j)=>d.classList.toggle('on',j<=i));pin.dataset.tone=cs[i].dataset.c;queueTone();const gs=$('#sigSpot');if(gs){gs.dataset.gMood=['happy','think','alert'][i];gs.dataset.gColor=cs[i].dataset.c;gs.dataset.gSay=['gSg','gSy','gSr'][i]}}}
addEventListener('scroll',pinTick,{passive:true});

/* --- story: one offer, six beats --- */
const story=$('#story'),stage2=$('#stage2');let beat=-1;
function storyTick(){if(!story||!$('#v-landing').classList.contains('on'))return;const r=story.getBoundingClientRect();const total=r.height-innerHeight;
  const p=total>0?Math.min(.999,Math.max(0,-r.top/total)):0;const b=Math.floor(p*7);if(b===beat)return;const prev=beat;beat=b;
  stage2.dataset.beat=b;$$('.g-spot[class*="sp"]',stage2).forEach((s,j)=>{if(j===b)s.setAttribute('data-g','');else s.removeAttribute('data-g')});
  $$('#tl li').forEach((l,j)=>{l.classList.toggle('on',j<=b);l.classList.toggle('cur',j===b)});$('#tl').style.setProperty('--tp',(b/6).toFixed(3));
  story.dataset.tone=b===4?'#EAB308':'#62E823';queueTone();
  const ds=$$('.st-chat .digits i');const dots=$('.st-chat .dots'),dg=$('.st-chat .digits');
  if(b===5&&innerWidth>860){const t=$('.sp5').getBoundingClientRect();ds.forEach((d,k)=>{const q=d.getBoundingClientRect();setTimeout(()=>{d.style.transform='translate('+(t.left+t.width/2-q.left)+'px,'+(t.top+t.height/2-q.top)+'px) scale(.2)';d.style.opacity='0'},reduce?0:300+k*60)});
    setTimeout(()=>{dg.style.display='none';dots.style.display='inline';dispatchEvent(new Event('g-pulse'))},reduce?0:300+ds.length*60+500)}
  else{dg.style.display='';dots.style.display='none';ds.forEach(d=>{d.style.transform='';d.style.opacity=''})}
}
addEventListener('scroll',storyTick,{passive:true});
$('.skip')&&$('.skip').addEventListener('click',e=>{e.preventDefault();$('#try').scrollIntoView({behavior:reduce?'auto':'smooth'})});addEventListener('resize',()=>{beat=-1;storyTick()});

/* --- route line --- */
const stepsEl=$('#steps');
function routeTick(){if(!stepsEl)return;const r=stepsEl.getBoundingClientRect();const p=Math.min(1,Math.max(0,(innerHeight*.6-r.top)/r.height));
  const h=$('.route',stepsEl).offsetHeight;stepsEl.style.setProperty('--p',p.toFixed(3));stepsEl.style.setProperty('--h',h+'px')}
addEventListener('scroll',routeTick,{passive:true});addEventListener('resize',routeTick);

/* --- platforms --- */
const PL=[
 {k:'yt',name:'YouTube',tone:'#FF0000',fill:'#FF0000',st:'v',stats:[['184K','subs'],['52K','avg'],['6.1%','eng']],bars:[30,42,38,55,48,62,58,70,66,80,74,90]},
 {k:'ig',name:'Instagram',tone:'#FF0069',fill:'currentColor',st:'soon',stats:[['96K','fol'],['21K','reach'],['4.3%','eng']],bars:[40,36,48,44,52,50,58,54,60,64,62,68]},
 {k:'tt',name:'TikTok',tone:'tt',fill:'currentColor',st:'rev',stats:[['240K','fol'],['88K','avg'],['8.2%','eng']],bars:[20,60,35,80,45,90,40,70,55,95,50,85]},
 {k:'tw',name:'Twitch',tone:'#9146FF',fill:'#9146FF',st:'s',stats:[['12K','fol'],['640','ccv'],['22h','hrs']],bars:[50,52,48,60,58,62,55,66,64,70,68,72]},
 {k:'kk',name:'Kick',tone:'#53FC19',fill:'#53FC19',dark:true,st:'s',stats:[['8K','fol'],['410','ccv'],['18h','hrs']],bars:[30,34,40,38,46,50,48,56,60,58,66,70]}
];
// Platforms the operator has switched on (NEXT_PUBLIC_LIVE_CONNECTIONS, passed
// in by LandingRedesign), so this page says what the Pricing page says.
(function(){const live=Array.isArray(OPTS.live)?OPTS.live:[];const map={tt:'tiktok',tw:'twitch',kk:'kick'};
  for(const p of PL){if(map[p.k]&&live.indexOf(map[p.k])!==-1)p.st='c'}})();
const PLT={
 en:{v:'Connected through the official API',c:'Connects through its own sign-in',nc:'Sign in on the platform and its public counts come from its official API. Audience country stays self-reported.',soon:'Self-reported, official link on the way',rev:'Self-reported, official link on the way',s:'Self-reported, official link on the way',
   subs:'Subscribers',avg:'Avg views per video',eng:'Engagement rate',fol:'Followers',reach:'Avg reach per post',ccv:'Avg concurrent viewers',hrs:'Streamed last month',
   synced:'Synced',connect:'Connect',nv:'Read from the platform API and marked verified in your media kit.',ns:'Until the official link is live, these numbers are typed in by you and labelled self-reported everywhere.'},
 ar:{v:'مربوط عبر الواجهة الرسمية',c:'يُربط بتسجيل الدخول في المنصة',nc:'سجّل الدخول في المنصة، فتأتي أرقامها العامة من واجهتها الرسمية. أما دولة الجمهور فتبقى ذاتية الإبلاغ.',soon:'ذاتي الإبلاغ، والربط الرسمي في الطريق',rev:'ذاتي الإبلاغ، والربط الرسمي في الطريق',s:'ذاتي الإبلاغ، والربط الرسمي في الطريق',
   subs:'المشتركون',avg:'متوسط المشاهدات للفيديو',eng:'معدل التفاعل',fol:'المتابعون',reach:'متوسط الوصول للمنشور',ccv:'متوسط المشاهدين المتزامنين',hrs:'ساعات بث الشهر الماضي',
   synced:'متزامن',connect:'اربط',nv:'تُقرأ من واجهة المنصة وتظهر موثّقة في ملفك الإعلاني.',ns:'إلى أن يعمل الربط الرسمي، تكتب هذه الأرقام بنفسك وتُوسم ذاتية الإبلاغ في كل مكان.'}
};
const ICONS={"yt": {"path": "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"}, "ig": {"path": "M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"}, "tt": {"path": "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"}, "tw": {"path": "M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z"}, "kk": {"path": "M1.333 0h8v5.333H12V2.667h2.667V0h8v8H20v2.667h-2.667v2.666H20V16h2.667v8h-8v-2.667H12v-2.666H9.333V24h-8Z"}};
let plCur=0;
const PLBG={yt:['#0F0F0F','#FF0000'],ig:['#FFF6FA','#FF0069'],tt:['#000000','#F43F5E'],tw:['#0E0E10','#9146FF'],kk:['#0B0E0F','#53FC19']};
function plTone(p){return p.tone==='tt'?(curTheme()==='dark'?'#E8E8E8':'#111111'):p.tone}
function buildPlTabs(){const w=$('#plTabs');w.innerHTML=PL.map((p,i)=>'<button type="button" role="tab" class="pl-tab" aria-selected="'+(i===plCur)+'" data-i="'+i+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="'+(p.dark?'currentColor':p.fill)+'" d="'+ICONS[p.k].path+'"/></svg>'+p.name+'</button>').join('');
  for(const b of $$('.pl-tab',w))b.addEventListener('click',()=>showPl(+b.dataset.i,true));
  w.onkeydown=e=>{if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;const d=(e.key==='ArrowRight')===(root.dir!=='rtl')?1:-1;const n=(plCur+d+PL.length)%PL.length;showPl(n,true);$$('.pl-tab',w)[n].focus()}}
function showPl(i,anim){plCur=i;const p=PL[i],T=PLT[lang],panel=$('#plPanel');
  $$('#plTabs .pl-tab').forEach((b,j)=>b.setAttribute('aria-selected',j===i));
  const path=$('#plPath');path.setAttribute('d',ICONS[p.k].path);path.setAttribute('fill',p.fill);$('#plTile').classList.toggle('dark',!!p.dark);
  $('#plName').textContent=p.name;const stc=$('#plStatus');stc.className='chip '+(p.st==='v'||p.st==='c'?'tag-v':'tag-s');stc.innerHTML='<span class="dot"></span>'+esc(T[p.st]);
  const b=$('#plBtn');b.textContent=p.st==='v'?T.synced:T.connect;b.disabled=false;
  $('#plStats').innerHTML=p.stats.map(s=>'<div><small>'+esc(T[s[1]])+'</small><b class="num">'+s[0]+'</b></div>').join('');
  $('#plBars').innerHTML=p.bars.map((h,j)=>'<i style="--h:'+h+'%;--i:'+j+'"></i>').join('');
  $('#plNote').textContent=p.st==='v'?T.nv:p.st==='c'?T.nc:T.ns;
  const sec=$('#connect');sec.dataset.tone=plTone(p);queueTone();
  const sp=$('#plSpot');if(sp){sp.dataset.gSay='gPl'+p.k;sp.dataset.gMood=p.st==='v'?'happy':'think';sp.dataset.gColor='#62E823'}
  const setW=()=>{sec.dataset.pl=p.k;$$('#plWorld .pw').forEach(w=>w.classList.toggle('on',w.classList.contains('w-'+p.k)));for(const c of $$('#plWorld .w-'+p.k+' .js-tick'))countUp(c)};
  if(anim&&!reduce&&sec.dataset.pl!==p.k){const wp=$('#plWipe'),tb=$$('#plTabs .pl-tab')[i];const sr=sec.getBoundingClientRect(),br=tb.getBoundingClientRect();
    wp.style.setProperty('--wx',(br.left+br.width/2-sr.left)+'px');wp.style.setProperty('--wy',(br.top+br.height/2-sr.top)+'px');wp.style.setProperty('--wipe',PLBG[p.k][0]);
    wp.classList.remove('go');void wp.offsetWidth;wp.classList.add('go');clearTimeout(showPl.t);showPl.t=setTimeout(()=>{setW();wp.classList.remove('go')},620)}
  else setW();
  if(anim&&!reduce){panel.classList.remove('swap');void panel.offsetWidth;panel.classList.add('swap');dispatchEvent(new Event('g-pulse'))}}
new IntersectionObserver(es=>{for(const e of es)$('#connect').classList.toggle('inview',e.isIntersecting)},{threshold:.3}).observe($('#connect'));
$('#plBtn').addEventListener('click',()=>{if(PL[plCur].st!=='v')say('notConn')});

/* --- audience tab tone --- */
for(const t of $$('.tabs button[data-tone]'))t.addEventListener('click',()=>{$('#who').dataset.tone=t.dataset.tone;queueTone()});

/* --- spotlight + magnetic --- */
if(fine&&!reduce){
  __docOn('pointermove',e=>{const c=e.target.closest&&e.target.closest('.spot');if(!c)return;const r=c.getBoundingClientRect();c.style.setProperty('--mx',(e.clientX-r.left)+'px');c.style.setProperty('--my',(e.clientY-r.top)+'px')},{passive:true});
  for(const m of $$('.mag')){m.addEventListener('pointermove',e=>{const r=m.getBoundingClientRect();const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;m.style.transform='translate('+(x*.16).toFixed(1)+'px,'+(y*.22).toFixed(1)+'px)'});
    m.addEventListener('pointerleave',()=>{m.style.transform=''})}
}

/* --- bento counts --- */
const cntObs=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){countUp(e.target);cntObs.unobserve(e.target)}},{threshold:.6});
for(const c of $$('#v-landing .js-count'))cntObs.observe(c);

/* --- deal room: counter composer + streamed draft --- */
const DRAFT={en:p=>"Thanks for thinking of me! For a 60–90 second integration my rate is $"+p.toLocaleString('en-US')+", including one link in the description for 30 days. Happy to share my verified stats.",
 ar:p=>"شكرًا إنكم فكرتوا فيّا! سعري لفيديو مدمج من 60 لـ90 ثانية هو "+p.toLocaleString('en-US')+"$، ويشمل رابطًا في الوصف لمدة 30 يومًا. ويسعدني أشارككم إحصاءاتي الموثّقة."};
let cPrice=1350;
const dTxt=$('#chat [data-t=draftP]');
function paintDraft(stream){const t=DRAFT[lang](cPrice);if(!stream||reduce){dTxt.textContent=t;return}
  const w=t.split(' ');dTxt.innerHTML='<span class="stream">'+w.map(x=>'<span class="sw">'+esc(x)+'</span>').join(' ')+'</span>';const ws=$$('.sw',dTxt);
  ws.forEach((s,i)=>setTimeout(()=>s.classList.add('in'),300+i*45))}
function paintComposer(){const r=$('#cpRange');if(!r)return;const v=+r.value;cPrice=v;$('#cpVal').textContent='$'+v.toLocaleString('en-US');
  const pc=(v-900)/(2000-900)*100;$('#cpMk').style.insetInlineStart=pc+'%';
  const z=$('#cpZone');const k=v<FAIR[0]?'cpLow':v>FAIR[1]?'cpHigh':'cpIn';z.textContent=lang==='ar'?AR[k]:EN[k];z.style.color=k==='cpIn'?'var(--ok)':'var(--warn)';paintDraft(false)}
$('#cpRange')&&$('#cpRange').addEventListener('input',paintComposer);

/* --- Ask G (command bar) --- */
const ASK={
 en:{items:[["inbox","Show deals waiting on me"],["spark","Draft a counter at $1,350"],["alert","Why is Lumen yellow?"],["gauge","Analyze a new offer"]],
   wait:"Two offers need your reply",open:"Open",nova:"Nova Energy Drinks",novaS:"Integrated video · fair $1,200–1,450",lumen:"Lumen Skincare",lumenS:"3 Shorts · capped at yellow",
   draftH:"Draft counter · waits for your approval",openDeal:"Open in the deal room",lumenH:"Why Lumen is yellow",
   lumenP:"The price is fair, but the audience country split is typed in by hand. A deal this size cannot reach green on self-reported numbers. Connect YouTube Analytics and it can.",
   connect:"See platforms",none:"Nothing matches. Try one of the suggestions."},
 ar:{items:[["inbox","اعرض الصفقات اللي مستنياني"],["spark","جهّز عرضًا مقابلًا بـ1,350$"],["alert","ليه لومين أصفر؟"],["gauge","حلّل عرضًا جديدًا"]],
   wait:"عرضان ينتظران ردك",open:"افتح",nova:"نوفا لمشروبات الطاقة",novaS:"فيديو مدمج · العادل 1,200–1,450$",lumen:"لومين للعناية بالبشرة",lumenS:"3 شورتس · مقيّد عند الأصفر",
   draftH:"عرض مقابل مقترح · ينتظر موافقتك",openDeal:"افتح في غرفة الصفقة",lumenH:"ليه لومين أصفر",
   lumenP:"السعر عادل، لكن توزيع الجمهور حسب الدولة مكتوب يدويًا. صفقة بهذا الحجم لا تصل إلى الأخضر بأرقام ذاتية الإبلاغ. اربطي تحليلات يوتيوب وتصل.",
   connect:"شوف المنصات",none:"لا توجد نتيجة. جرّب أحد الاقتراحات."}
};
const ck=$('#cmdk');let ckLast=null,ckSel=0;
function ckList(f){const A=ASK[lang];const ul=$('#ckList');const q=(f||'').trim().toLowerCase();
  const its=A.items.map((it,i)=>[it,i]).filter(([it])=>!q||it[1].toLowerCase().includes(q));
  ul.innerHTML=its.length?its.map(([it,i],j)=>'<li><button type="button" data-a="'+i+'" class="'+(j===0?'act':'')+'"><svg class="ico"><use href="#i-'+it[0]+'"/></svg><span>'+esc(it[1])+'</span></button></li>').join(''):'<li class="sample" style="padding:12px">'+esc(A.none)+'</li>';
  ckSel=0;for(const b of $$('button',ul))b.addEventListener('click',()=>ckDo(+b.dataset.a))}
function ckOpen(){ckLast=document.activeElement;ck.classList.add('open');ck.setAttribute('aria-hidden','false');$('#ckOut').innerHTML='';$('#ckIn').value='';ckList('');requestAnimationFrame(()=>{ck.classList.add('show');$('#ckIn').focus()})}
function ckClose(){ck.classList.remove('show');ck.setAttribute('aria-hidden','true');setTimeout(()=>ck.classList.remove('open'),reduce?0:240);if(ckLast&&ckLast.focus)ckLast.focus()}
function ckDo(a){const A=ASK[lang],o=$('#ckOut');
  if(a===3){ckClose();location.hash='try';return}
  o.innerHTML='<div class="gen"><div class="shimmer" style="width:40%"></div><div class="shimmer"></div><div class="shimmer" style="width:75%"></div></div>';
  setTimeout(()=>{let h='';
    if(a===0)h='<div class="gen"><div class="gen-h"><svg class="ico"><use href="#i-inbox"/></svg>'+esc(A.wait)+'</div>'+
      '<div class="mrow" style="justify-content:space-between"><div><b>'+esc(A.nova)+'</b><br><small class="sample">'+esc(A.novaS)+'</small></div><a class="btn btn-o btn-sm js-ckgo" href="#deal">'+esc(A.open)+'</a></div>'+
      '<div class="mrow" style="justify-content:space-between"><div><b>'+esc(A.lumen)+'</b><br><small class="sample">'+esc(A.lumenS)+'</small></div><span class="sig sig-y"><span class="dot"></span>'+(lang==='ar'?AR.sYellow:'Proceed with care')+'</span></div></div>';
    if(a===1)h='<div class="gen"><div class="gen-h"><svg class="ico"><use href="#i-spark"/></svg>'+esc(A.draftH)+'</div><p>'+esc(DRAFT[lang](1350))+'</p><div><a class="btn btn-p btn-sm js-ckgo" href="#deal">'+esc(A.openDeal)+'</a></div></div>';
    if(a===2)h='<div class="gen"><div class="gen-h"><svg class="ico"><use href="#i-alert"/></svg>'+esc(A.lumenH)+'</div><p>'+esc(A.lumenP)+'</p><div class="tri" style="gap:8px"><i style="--c:var(--sig-g);width:14px;height:14px;opacity:.3"></i><i style="--c:var(--sig-y);width:14px;height:14px"></i><i style="--c:var(--sig-r);width:14px;height:14px;opacity:.3"></i></div><div><a class="btn btn-o btn-sm js-ckgo" href="#connect">'+esc(A.connect)+'</a></div></div>';
    o.innerHTML=h;for(const g of $$('.js-ckgo',o))g.addEventListener('click',()=>ckClose())},reduce?0:650)}
for(const b of $$('.js-ask'))b.addEventListener('click',ckOpen);
for(const c of $$('.js-ckclose'))c.addEventListener('click',ckClose);
$('#ckIn').addEventListener('input',e=>ckList(e.target.value));
ck.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();ckClose();return}
  const bs=$$('#ckList button');if(!bs.length)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();ckSel=(ckSel+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length;bs.forEach((b,i)=>b.classList.toggle('act',i===ckSel));bs[ckSel].focus()}
  if(e.key==='Enter'&&document.activeElement===$('#ckIn')){e.preventDefault();bs[ckSel].click()}
  if(e.key==='Tab'){const f=[$('#ckIn'),...$$('button,a',$('.cmdk-p'))];const i=f.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&i===f.length-1){e.preventDefault();f[0].focus()}}});



setLang(lang);arm(HOST);movePill();
document.fonts&&document.fonts.ready.then(()=>{if(__alive)movePill()});
setTimeout(()=>$('#hero').classList.add('go'),50);pinTick();storyTick();routeTick();queueTone();
const __mo=new MutationObserver(()=>{try{showPl(plCur);queueTone()}catch(e){}});__mo.observe(root,{attributes:true,attributeFilter:['class']});__mos.push(__mo);
/* G, the Green Light guide: drawing only (shared by the page and by offline previews).
   A dark glass lamp with a lit visor: the eyes are the light, the colour is the signal. */
(function (root) {
  function hexRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rgba(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')'; }
  const SIG = ['#62E823', '#EAB308', '#E5484D'];
  const W = [255, 255, 255];

  function capsule(ctx, cx, cy, w, h) {
    const rr = Math.min(w, h) / 2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(cx - w / 2, cy - h / 2, w, h, rr); else ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, 7);
  }

  // s: {color:[r,g,b], lookX, lookY (-1..1), blink 0..1, mood 'calm'|'happy'|'think'|'worried'|'alert',
  //     talk 0..1, t seconds, squash -1..1, glow 0..1, ring 0..1, tilt radians, light 'dark'|'light' page}
  function drawG(ctx, x, y, r, s) {
    const c = s.color, t = s.t || 0, glow = s.glow == null ? 1 : s.glow;
    const hot = mix(c, W, 0.55);
    ctx.save();
    ctx.translate(x, y);
    // bloom behind
    ctx.globalCompositeOperation = s.light ? 'source-over' : 'lighter';
    let g = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 3.2);
    g.addColorStop(0, rgba(c, (s.light ? 0.28 : 0.38) * glow)); g.addColorStop(0.4, rgba(c, 0.1 * glow)); g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 3.2, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    // orbits
    const ra = s.ring || 0;
    if (ra > 0.01) {
      ctx.lineWidth = Math.max(1, r * 0.018);
      ctx.strokeStyle = s.light ? 'rgba(15,59,44,' + 0.25 * ra + ')' : 'rgba(255,255,255,' + 0.2 * ra + ')';
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(0, 0, r * 1.5, 0, 7); ctx.stroke();
      ctx.setLineDash([r * 0.05, r * 0.09]);
      ctx.beginPath(); ctx.arc(0, 0, r * 2.15, t * 0.2, t * 0.2 + 6.28); ctx.stroke();
      ctx.setLineDash([]);
      for (let i = 0; i < 3; i++) {
        const a = t * 0.55 + i * 2.094;
        ctx.globalAlpha = ra; ctx.fillStyle = SIG[i];
        ctx.beginPath(); ctx.arc(Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5, r * 0.065, 0, 7); ctx.fill();
        ctx.globalAlpha = ra * 0.35;
        ctx.beginPath(); ctx.arc(Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5, r * 0.16, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // shell (dark glass housing)
    const sq = s.squash || 0;
    ctx.rotate(s.tilt || 0);
    ctx.scale(1 + sq * 0.1, 1 - sq * 0.09);
    g = ctx.createRadialGradient(-r * 0.3, -r * 0.45, r * 0.1, 0, 0, r * 1.02);
    g.addColorStop(0, '#2E4A3D'); g.addColorStop(0.45, '#12241B'); g.addColorStop(1, '#050C08');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    // coloured rim light (bottom-right), the signal reflected on the glass
    g = ctx.createRadialGradient(r * 0.45, r * 0.55, r * 0.2, r * 0.3, r * 0.4, r * 1.1);
    g.addColorStop(0, rgba(c, 0.55)); g.addColorStop(1, rgba(c, 0));
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.clip();
    ctx.fillStyle = g; ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
    ctx.lineWidth = r * 0.035; ctx.strokeStyle = rgba(hot, 0.7);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.985, 0.05 * Math.PI, 0.7 * Math.PI); ctx.stroke();
    ctx.lineWidth = r * 0.02; ctx.strokeStyle = 'rgba(255,255,255,.35)';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.985, 1.05 * Math.PI, 1.55 * Math.PI); ctx.stroke();
    // visor (face screen), follows the gaze a little
    const lx = (s.lookX || 0) * r * 0.14, ly = (s.lookY || 0) * r * 0.1;
    const vx = lx * 0.6, vy = -r * 0.02 + ly * 0.6;
    g = ctx.createLinearGradient(0, vy - r * 0.42, 0, vy + r * 0.42);
    g.addColorStop(0, '#020604'); g.addColorStop(1, '#0B1A12');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(vx, vy, r * 0.72, r * 0.46, 0, 0, 7); ctx.fill();
    ctx.lineWidth = r * 0.02; ctx.strokeStyle = rgba(c, 0.35);
    ctx.beginPath(); ctx.ellipse(vx, vy, r * 0.72, r * 0.46, 0, 0, 7); ctx.stroke();
    // eyes: light
    const mood = s.mood || 'calm', bl = Math.min(1, Math.max(0, s.blink || 0));
    const ex = r * 0.27, ey = vy - r * 0.04 + ly * 0.6;
    ctx.save();
    ctx.beginPath(); ctx.ellipse(vx, vy, r * 0.7, r * 0.44, 0, 0, 7); ctx.clip();
    ctx.shadowColor = rgba(c, 1); ctx.shadowBlur = r * 0.35;
    ctx.fillStyle = rgba(hot, 1); ctx.strokeStyle = rgba(hot, 1); ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      const cx = side * ex + lx;
      if (mood === 'happy') {
        ctx.lineWidth = r * 0.085;
        ctx.beginPath(); ctx.arc(cx, ey + r * 0.07, r * 0.11, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      } else {
        let w = r * 0.15, h = r * 0.3;
        if (mood === 'alert') { w *= 1.15; h *= 1.05; }
        if (mood === 'think') { h *= 0.55; }
        h = Math.max(r * 0.03, h * (1 - bl));
        if (mood === 'worried') {
          ctx.save(); ctx.translate(cx, ey); ctx.rotate(side * -0.28); capsule(ctx, 0, 0, w, h); ctx.fill(); ctx.restore();
        } else if (mood === 'alert') {
          ctx.save(); ctx.translate(cx, ey + r * 0.02); ctx.rotate(side * 0.38); capsule(ctx, 0, 0, w * 1.05, h * 0.62); ctx.fill(); ctx.restore();
        } else {
          capsule(ctx, cx, ey - (mood === 'think' ? r * 0.05 : 0), w, h); ctx.fill();
        }
      }
    }
    // voice line when talking
    const talk = s.talk || 0;
    if (talk > 0.02) {
      ctx.lineWidth = r * 0.035; ctx.beginPath();
      const n = 9, span = r * 0.36, by = ey + r * 0.26;
      for (let i = 0; i <= n; i++) {
        const px = lx - span / 2 + (span * i) / n;
        const amp = Math.sin(i / n * Math.PI) * talk * r * 0.07 * Math.sin(t * 22 + i * 1.7);
        i ? ctx.lineTo(px, by + amp) : ctx.moveTo(px, by + amp);
      }
      ctx.stroke();
    } else if (mood === 'happy') {
      ctx.lineWidth = r * 0.04; ctx.beginPath(); ctx.arc(lx, ey + r * 0.12, r * 0.09, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
    }
    ctx.restore();
    // glass specular on top
    g = ctx.createLinearGradient(0, -r, 0, -r * 0.2);
    g.addColorStop(0, 'rgba(255,255,255,.32)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(-r * 0.05, -r * 0.6, r * 0.62, r * 0.3, -0.15, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.7)';
    ctx.beginPath(); ctx.ellipse(-r * 0.48, -r * 0.5, r * 0.07, r * 0.035, -0.7, 0, 7); ctx.fill();
    ctx.restore();
  }
  root.GDraw = { drawG, hexRgb, mix, rgba };
})(typeof window !== 'undefined' ? window : globalThis);

/* G engine v2: one guide with five clear states (idle, look, think, react, speak).
   Big in the hero, the narrator of the story, and a small companion everywhere else.
   It speaks at three moments only (hello, the story, your own offer) or when you tap it. */
(function () {
  const app = window.GLAPP; if (!app || !window.GDraw) return;
  const { drawG, hexRgb, mix, rgba } = window.GDraw;
  const docEl = document.documentElement, body = HOST;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const cv = HOST.querySelector('#'+'gcan'); const ctx = cv.getContext('2d');
  const say = HOST.querySelector('#'+'gsay'); const sayTxt = say.querySelector('.gsay-t');
  const btn = HOST.querySelector('#'+'gbtn'), mute = HOST.querySelector('#'+'gmute');
  const chat = HOST.querySelector('#'+'gchat'), chatB = HOST.querySelector('#'+'gchatB'), chatQ = HOST.querySelector('#'+'gchatQ');
  let W = 0, H = 0, DPR = 1;
  function size() { W = innerWidth; H = innerHeight; DPR = Math.min(devicePixelRatio || 1, 2); cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
  size(); addEventListener('resize', size);
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  let muted = store.get('g-muted') === '1';

  // ---------- state ----------
  const LIME = hexRgb('#62E823');
  const G = { x: W * 0.72, y: H * 0.42, vx: 0, vy: 0, r: 60, vr: 0, color: LIME.slice(), target: LIME.slice(), mood: 'calm', ring: 0,
    blink: 0, talk: 0, squash: 0, tilt: 0, lookX: 0, lookY: 0, shake: 0, hop: 0, think: 0 };
  let state = 'idle', anchorEl = null, sayKey = '', sayText = '', typed = 0, typeT = 0, holdUntil = 0, forced = null;
  let dockSec = '', dockUntil = 0, greetedAt = 0, thinkUntil = 0, idleLook = { x: 0, y: 0, t: 0 }, lastInput = performance.now();
  const mouse = { x: -1, y: -1, t: 0 };
  addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = performance.now(); lastInput = mouse.t; }, { passive: true });
  addEventListener('scroll', () => { lastInput = performance.now(); }, { passive: true });
  const sparks = [];

  function text(key) {
    if (app.lang === 'ar') return (app.AR && app.AR[key]) || '';
    if (app.EN && app.EN[key]) return app.EN[key];
    const el = HOST.querySelector('[data-t="' + key + '"]'); return el ? (el.dataset.en || el.textContent) : '';
  }

  // ---------- reactions ----------
  function react(kind) {
    if (reduce) return;
    if (kind === 'g') { G.vy -= 420; G.squash = -1; for (let i = 0; i < 8; i++) sparks.push({ a: -Math.PI / 2 + (i - 3.5) * 0.42, d: 0, l: 1 }); }
    if (kind === 'y') { G.tilt = 0.35; }
    if (kind === 'r') { G.shake = 1; }
  }

  // ---------- anchors ----------
  function pickAnchor() {
    const v = HOST.querySelector('.view.on'); if (!v || v.id !== 'v-landing') return null;
    let best = null, bestD = 1e9;
    for (const el of v.querySelectorAll('[data-g]')) {
      const b = el.getBoundingClientRect();
      if (!b.width || b.bottom < H * 0.12 || b.top > H * 0.88) continue;
      const cy = Math.min(Math.max(b.top + b.height / 2, 0), H);
      const d = Math.abs(cy - H * 0.5) - (+el.dataset.gPri || 0);
      if (d < bestD) { bestD = d; best = el; }
    }
    return best;
  }
  function tone() { return getComputedStyle(docEl).getPropertyValue('--tone').trim() || '#62E823'; }
  function anchorPose(el) {
    const b = el.getBoundingClientRect(), small = W < 700;
    const r = { s: small ? 20 : 26, m: small ? 34 : 46, l: small ? 50 : 70, xl: small ? 64 : 104 }[el.dataset.gSize || 'm'] || 40;
    let x = b.left + b.width / 2, y = b.top + b.height / 2;
    x = Math.min(Math.max(x, r * 1.6), W - r * 1.6); y = Math.min(Math.max(y, r * 1.6 + 56), H - r * 1.6 - 80);
    let col = el.dataset.gColor || 'tone'; if (col === 'tone') col = tone();
    return { x, y, r, mood: el.dataset.gMood || 'calm', ring: el.dataset.gRing ? 1 : 0, say: el.dataset.gSay || '', col, bubble: el.dataset.gBubble || 'below', hero: el.dataset.gPri === '60', react: el.dataset.gReact || '' };
  }
  function dockPose() {
    const small = W < 700, r = small ? 22 : 26, rtl = docEl.dir === 'rtl';
    return { x: rtl ? 56 : W - 56, y: H - (small ? 170 : 150), r, mood: 'calm', ring: 0, say: '', col: '#62E823', bubble: 'above', dock: true };
  }

  // ---------- speech ----------
  function speak(t, key) {
    if (!t) { if (sayText) { say.classList.remove('on'); sayText = ''; sayKey = ''; } return; }
    if (t === sayText) return;
    sayText = t; sayKey = key || ''; typed = reduce ? t.length : 0; typeT = 0;
    sayTxt.textContent = reduce ? t : ''; say.classList.add('on');
  }
  addEventListener('g-say', e => {
    const d = e.detail || {};
    forced = { text: d.text || text(d.key), key: d.key, mood: d.mood, col: d.color };
    holdUntil = performance.now() + (d.hold || 6000); thinkUntil = 0;
    if (d.react) react(d.react);
  });
  addEventListener('g-think', e => { thinkUntil = performance.now() + ((e.detail && e.detail.ms) || 2000); });
  addEventListener('g-pulse', () => { G.squash = -1; });
  addEventListener('g-lang', () => { const k = sayKey; sayText = ''; if (k) speak(text(k), k); buildQ(); });

  // ---------- mute ----------
  function paintMute() { mute.setAttribute('aria-pressed', muted); mute.innerHTML = '<svg class="ico"><use href="#i-' + (muted ? 'mute' : 'vol') + '"/></svg>'; mute.setAttribute('aria-label', muted ? 'Unmute G' : 'Mute G'); }
  mute.addEventListener('click', () => { muted = !muted; store.set('g-muted', muted ? '1' : '0'); paintMute(); if (muted) speak(''); });
  paintMute();

  // ---------- chat (tap G) ----------
  const QA = [
    { q: 'gq1', a: 'gA1', mood: 'happy', react: 'g' },
    { q: 'gq2', a: 'a3', mood: 'think' },
    { q: 'gq3', a: 'a2', mood: 'happy' },
    { q: 'gq4', a: 'a1', mood: 'calm' },
    { q: 'gq5', go: '#try' }
  ];
  let chatTalking = 0;
  function addMsg(cls, t) { const m = document.createElement('div'); m.className = 'gm ' + cls; m.textContent = t; chatB.append(m); chatB.scrollTop = chatB.scrollHeight; return m; }
  function buildQ() {
    chatQ.innerHTML = '';
    for (const it of QA) { const b = document.createElement('button'); b.type = 'button'; b.textContent = text(it.q); b.addEventListener('click', () => ask(it)); chatQ.append(b); }
  }
  function ask(it) {
    if (it.go) { closeChat(); const t = HOST.querySelector(it.go); if (t) t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); forced = { text: muted ? '' : text('gTry'), key: 'gTry', mood: 'happy' }; holdUntil = performance.now() + 5000; return; }
    addMsg('u', text(it.q));
    const ty = document.createElement('div'); ty.className = 'gm g typing'; ty.innerHTML = '<i></i><i></i><i></i>'; chatB.append(ty); chatB.scrollTop = chatB.scrollHeight;
    thinkUntil = performance.now() + 700;
    setTimeout(() => {
      ty.remove(); const full = text(it.a); const m = addMsg('g', reduce ? full : '');
      forced = { text: '', mood: it.mood }; holdUntil = performance.now() + 4000; if (it.react) react(it.react);
      if (reduce) return; let i = 0; chatTalking = 1;
      const step = () => { i = Math.min(full.length, i + 3); m.textContent = full.slice(0, i); chatB.scrollTop = chatB.scrollHeight; if (i < full.length) setTimeout(step, 22); else chatTalking = 0; };
      step();
    }, reduce ? 0 : 700);
  }
  function openChat() {
    chat.classList.add('open'); chat.hidden = false; btn.setAttribute('aria-expanded', 'true');
    if (!chatB.childElementCount) { addMsg('g', text('gHello')); }
    buildQ(); speak(''); G.squash = -1;
    const f = chatQ.querySelector('button'); if (f) f.focus();
  }
  function closeChat() { chat.classList.remove('open'); chat.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
  HOST.querySelector('#'+'gchatX').addEventListener('click', () => { closeChat(); btn.focus(); });
  chat.addEventListener('keydown', e => { if (e.key === 'Escape') { closeChat(); btn.focus(); } });
  let hover = false;
  btn.addEventListener('pointerenter', () => { hover = true; });
  btn.addEventListener('pointerleave', () => { hover = false; });
  btn.addEventListener('click', () => { chat.classList.contains('open') ? closeChat() : openChat(); });

  // ---------- loop ----------
  let last = performance.now(), nextBlink = 1.4, blinkPhase = -1, active = false, T = 0, prevAnchor = null;
  function frame(now) {
    requestAnimationFrame(frame);
    const on = body.classList.contains('v-landing') && !document.hidden;
    if (!on) { if (active) { ctx.clearRect(0, 0, W, H); speak(''); closeChat(); btn.hidden = true; body.classList.remove('g-docked'); active = false; } last = now; return; }
    if (!active) { active = true; btn.hidden = false; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;

    const el = pickAnchor();
    const p = el ? anchorPose(el) : dockPose();
    body.classList.toggle('g-docked', !!p.dock);
    if (el !== prevAnchor) { prevAnchor = el; if (p.react) react(p.react); }

    // which state are we in
    const forcedOn = forced && now < holdUntil; if (!forcedOn) forced = null;
    const thinking = now < thinkUntil;
    const lookRecent = fine && now - mouse.t < 3500 && mouse.x >= 0;
    const near = lookRecent && Math.hypot(mouse.x - G.x, mouse.y - G.y) < G.r * 2.6;
    let mood = (forcedOn && forced.mood) || p.mood;
    if (thinking) mood = 'think';
    if (hover || near) mood = 'happy';
    G.mood = mood;
    try { G.target = hexRgb((forcedOn && forced.col) || (p.dock ? '#62E823' : p.col)); } catch (_) {}

    // speech policy: G narrates each section; when docked it says one line as you enter a new section
    if (p.dock) {
      const sec = [...HOST.querySelectorAll('#v-landing [data-g-dock]')].find(n => { const b = n.getBoundingClientRect(); return b.top < H * 0.55 && b.bottom > H * 0.45; });
      const k = sec ? sec.dataset.gDock : '';
      if (k !== dockSec) { dockSec = k; dockUntil = k ? now + 5500 : 0; }
    } else dockSec = '';
    let line = '', key = '';
    if (forcedOn && forced.text) { line = forced.text; key = forced.key; }
    else if (p.hero) { if (!greetedAt) greetedAt = now; line = text(p.say); key = p.say; }
    else if (!p.dock && p.say) { line = text(p.say); key = p.say; }
    else if (p.dock && hover && !chat.classList.contains('open')) { line = text('gAsk'); key = 'gAsk'; }
    else if (p.dock && dockSec && now < dockUntil) { line = text(dockSec); key = dockSec; }
    if (muted && !(p.dock && hover)) line = '';
    if (chat.classList.contains('open')) line = '';
    speak(line, key);

    // springs
    const bob = reduce ? 0 : Math.sin(T * 1.6) * p.r * 0.07;
    const tx = p.x + (G.shake > 0 ? Math.sin(T * 60) * 6 * G.shake : 0), ty = p.y + bob;
    if (reduce) { G.x = tx; G.y = ty; G.r = p.r; G.vx = G.vy = 0; }
    else {
      const k = 80, d = 12.5;
      G.vx += ((tx - G.x) * k - G.vx * d) * dt; G.vy += ((ty - G.y) * k - G.vy * d) * dt;
      G.x += G.vx * dt; G.y += G.vy * dt;
      G.vr += ((p.r - G.r) * 110 - G.vr * 14) * dt; G.r += G.vr * dt;
    }
    if (G.r < 4) G.r = 4;
    G.shake = Math.max(0, G.shake - dt * 1.8);
    const sp = Math.hypot(G.vx, G.vy);
    G.squash += ((Math.min(0.5, sp / 2600)) - G.squash) * Math.min(1, dt * 7);
    G.tilt += ((Math.max(-0.3, Math.min(0.3, G.vx / 2800))) - G.tilt) * Math.min(1, dt * 4);
    G.color = mix(G.color, G.target, Math.min(1, dt * 4));
    G.ring += (((p.ring || hover) ? 1 : 0) - G.ring) * Math.min(1, dt * 4);
    G.think += ((thinking ? 1 : 0) - G.think) * Math.min(1, dt * 6);

    // gaze: cursor > attention target > travel direction > idle glances
    let gx = 0, gy = 0;
    if (lookRecent) { gx = (mouse.x - G.x) / (W * 0.3); gy = (mouse.y - G.y) / (H * 0.3); state = 'look'; }
    else if (sp > 60) { gx = G.vx / 900; gy = G.vy / 900; }
    else if (chat.classList.contains('open')) { const b = chat.getBoundingClientRect(); gx = (b.left + b.width / 2 - G.x) / (W * 0.3); gy = (b.top + b.height / 2 - G.y) / (H * 0.3); }
    else { if (now > idleLook.t) { idleLook = { x: (Math.random() - 0.5) * 1.2, y: (Math.random() - 0.5) * 0.6, t: now + 2500 + Math.random() * 3000 }; } gx = idleLook.x; gy = idleLook.y; state = 'idle'; }
    if (thinking) { gx = 0.3; gy = -0.7; }
    gx = Math.max(-1, Math.min(1, gx)); gy = Math.max(-1, Math.min(1, gy));
    G.lookX += (gx - G.lookX) * Math.min(1, dt * 9); G.lookY += (gy - G.lookY) * Math.min(1, dt * 9);

    // blink (double blink sometimes)
    nextBlink -= dt;
    if (blinkPhase < 0 && nextBlink <= 0) { blinkPhase = 0; nextBlink = Math.random() < 0.18 ? 0.22 : 2.4 + Math.random() * 3.2; }
    if (blinkPhase >= 0) { blinkPhase += dt / 0.15; G.blink = blinkPhase < 0.5 ? blinkPhase * 2 : 2 - blinkPhase * 2; if (blinkPhase >= 1) { blinkPhase = -1; G.blink = 0; } }

    // typing
    if (sayText && typed < sayText.length) { typeT += dt; while (typeT > 0.026 && typed < sayText.length) { typeT -= 0.026; typed++; } sayTxt.textContent = sayText.slice(0, typed); }
    const talking = (sayText && typed < sayText.length) || chatTalking;
    G.talk += ((talking ? 1 : 0) - G.talk) * Math.min(1, dt * 10);
    if (talking) state = 'speak'; else if (thinking) state = 'think'; else if (forcedOn && forced.mood && forced.mood !== 'calm') state = 'react';
    body.dataset.gState = state;

    // draw
    ctx.clearRect(0, 0, W, H);
    const darkCtx = (app.isDark && app.isDark()) || !!(el && el.closest('.story'));
    const light = !darkCtx;
    // contact shadow grounds G on the page
    const sh = Math.max(0.35, 1 - Math.abs(bob) / (p.r * 0.5));
    ctx.fillStyle = light ? 'rgba(14,18,16,' + 0.13 * sh + ')' : 'rgba(0,0,0,' + 0.35 * sh + ')';
    ctx.beginPath(); ctx.ellipse(G.x, p.y + G.r * 1.35, G.r * 0.7 * sh, G.r * 0.13 * sh, 0, 0, 7); ctx.fill();
    drawG(ctx, G.x, G.y, G.r, { color: G.color, mood: G.mood, lookX: G.lookX, lookY: G.lookY, blink: G.blink, talk: G.talk, t: T, squash: G.squash, ring: G.ring, tilt: G.tilt, light });
    // thinking: a small glass pill above the head with three dots that pulse in turn
    if (G.think > 0.02) {
      const pw = Math.max(34, G.r * 0.95), ph = Math.max(14, G.r * 0.3), px = G.x - pw / 2, py = G.y - G.r * 1.32 - ph - 6 * (1 - G.think);
      ctx.save(); ctx.globalAlpha = G.think;
      ctx.fillStyle = light ? 'rgba(255,255,255,.92)' : 'rgba(18,24,20,.88)';
      ctx.strokeStyle = light ? 'rgba(15,59,44,.14)' : 'rgba(255,255,255,.12)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(px, py, pw, ph, ph / 2); ctx.fill(); ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const k = 0.5 + 0.5 * Math.sin(T * 7 - i * 0.9), dr = ph * 0.13 * (0.8 + 0.45 * k);
        ctx.fillStyle = rgba(light ? [15, 59, 44] : G.color, 0.35 + 0.6 * k);
        ctx.beginPath(); ctx.arc(px + pw * (0.3 + i * 0.2), py + ph / 2 - k * ph * 0.08, dr, 0, 7); ctx.fill();
      }
      ctx.restore();
    }
    // reaction burst: short light streaks leave the shell and fade
    ctx.save(); ctx.lineCap = 'round';
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]; s.l -= dt * 1.8; s.d += dt * G.r * 1.6 * s.l;
      if (s.l <= 0) { sparks.splice(i, 1); continue; }
      const r0 = G.r * 1.12 + s.d, len = G.r * 0.22 * s.l;
      ctx.strokeStyle = rgba(G.color, Math.min(1, s.l * 1.3)); ctx.lineWidth = Math.max(1.5, G.r * 0.045);
      ctx.beginPath(); ctx.moveTo(G.x + Math.cos(s.a) * r0, G.y + Math.sin(s.a) * r0); ctx.lineTo(G.x + Math.cos(s.a) * (r0 + len), G.y + Math.sin(s.a) * (r0 + len)); ctx.stroke();
    }
    ctx.restore();
    G.squash *= Math.exp(-dt * 3);

    // hit target + bubble
    const hr = Math.max(24, G.r);
    btn.style.transform = 'translate(' + (G.x - hr) + 'px,' + (G.y - hr) + 'px)'; btn.style.width = btn.style.height = hr * 2 + 'px';
    if (say.classList.contains('on')) {
      const bw = say.offsetWidth, bh = say.offsetHeight, gap = G.r * 1.3 + 12;
      let mode = p.bubble || 'below', bx, by;
      if (mode.indexOf('dock:') === 0) { const host = HOST.querySelector(mode.slice(5)); if (host) { const hb = host.getBoundingClientRect(); bx = hb.left + hb.width / 2 - bw / 2; by = hb.bottom - bh - 18; } else mode = 'below'; }
      if (mode === 'below') { bx = G.x - bw / 2; by = G.y + gap; if (by + bh > H - 80) by = W < 600 ? Math.max(8, H - 80 - bh) : G.y - gap - bh; }
      else if (mode === 'above') { bx = docEl.dir === 'rtl' ? G.x - G.r : G.x + G.r - bw; by = G.y - gap - bh; }
      bx = Math.min(Math.max(bx, 12), W - bw - 12); by = Math.min(Math.max(by, 64), H - bh - 76);
      say.style.transform = 'translate(' + bx + 'px,' + by + 'px)';
    }
  }
  requestAnimationFrame(frame);
})();

  }catch(err){ if(window.console)console.error('[landing]',err); }
  return function stop(){
    __alive=false;
    for(const [t,n,f,o] of __subs)t.removeEventListener(n,f,o);
    for(const o of __obs)o.disconnect();
    for(const m of __mos)m.disconnect();
    for(const id of __timers){window.clearTimeout(id);window.clearInterval(id)}
    document.documentElement.style.removeProperty('--tone');
  };
}
window.GLLanding={start:start};
})();
