import { LegalLayout, type LegalDoc } from './LegalLayout'

const doc: Record<'en' | 'ar', LegalDoc> = {
  en: {
    title: 'Privacy Policy',
    intro:
      'This policy explains what ThreeKeys ("we"), operated by [COMPANY NAME], collects and why. It is a template and must be reviewed for your jurisdiction ([JURISDICTION]) before launch.',
    sections: [
      { heading: 'What we collect from account holders', body: ['Email address, username, display name, password hash (managed by our authentication provider) and account settings. If you sign in with Google, we receive your email address and basic profile name from Google.'] },
      { heading: 'What we collect from senders', body: ['Senders do not need an account. We store the message, optional clue, chest design, and the sender name they typed. The name is kept in a protected table that no other user can read; it is shown to the recipient only after a correct guess.', 'For abuse prevention we store a keyed hash (HMAC) of the sender\'s IP address, never the raw IP. Rate-limit logs are deleted automatically after about two days.'] },
      { heading: 'Anonymity and its limits', body: ['Sender names are hidden from other users, including recipients, unless the recipient guesses correctly within three attempts. After three wrong guesses the recipient can never retrieve the name through the app.', 'Anonymity applies to other users, not necessarily to authorised platform administrators or our infrastructure providers, who could technically access stored data, for example to respond to valid legal requests or investigate serious abuse.'] },
      { heading: 'How we use data', body: ['To deliver treasures, run the guessing game, prevent spam and abuse, review reports, and keep the service secure. We do not sell personal data and we do not use fake messages or notifications to drive engagement.'] },
      { heading: 'Service providers', body: ['Hosting: [HOSTING PROVIDER, e.g. Vercel]. Database and authentication: [DATABASE PROVIDER, e.g. Supabase] in region [REGION]. CAPTCHA (if enabled): Cloudflare Turnstile. Each processes data under its own terms.'] },
      { heading: 'Retention and deletion', body: ['Recipients can delete any treasure at any time. Deleting your account permanently removes your profile and every treasure you received. Reports keep a copy of the reported message for moderation for [RETENTION PERIOD].'] },
      { heading: 'Your rights', body: ['Depending on where you live you may have rights to access, correct, export or delete your data. Contact [CONTACT EMAIL].'] },
      { heading: 'Children', body: ['ThreeKeys is not intended for children under [MINIMUM AGE, e.g. 13 or 16].'] },
      { heading: 'Contact', body: ['[COMPANY NAME], [POSTAL ADDRESS], [CONTACT EMAIL].'] },
    ],
  },
  ar: {
    title: 'سياسة الخصوصية',
    intro: 'توضح هذه السياسة ما تجمعه ThreeKeys ("نحن")، التي تديرها [اسم الشركة]، ولماذا. هذا نموذج ويجب مراجعته وفق الولاية القضائية ([الولاية القضائية]) قبل الإطلاق.',
    sections: [
      { heading: 'ما نجمعه من أصحاب الحسابات', body: ['البريد الإلكتروني واسم المستخدم والاسم الظاهر وتجزئة كلمة المرور (يديرها مزوّد المصادقة) وإعدادات الحساب. عند تسجيل الدخول عبر Google نستلم بريدك الإلكتروني واسمك الأساسي من Google.'] },
      { heading: 'ما نجمعه من المُرسِلين', body: ['لا يحتاج المُرسِلون إلى حساب. نخزّن الرسالة والتلميح الاختياري وتصميم الصندوق واسم المُرسِل الذي كتبه. يُحفظ الاسم في جدول محمي لا يستطيع أي مستخدم آخر قراءته، ولا يظهر للمستلم إلا بعد تخمين صحيح.', 'لمنع الإساءة نخزّن تجزئة مفتاحية (HMAC) لعنوان IP الخاص بالمُرسِل، ولا نخزّن العنوان نفسه أبدًا. تُحذف سجلات تحديد المعدل تلقائيًا بعد نحو يومين.'] },
      { heading: 'إخفاء الهوية وحدوده', body: ['تُخفى أسماء المُرسِلين عن المستخدمين الآخرين، بمن فيهم المستلمون، ما لم يخمّن المستلم الاسم بشكل صحيح خلال ثلاث محاولات. بعد ثلاثة تخمينات خاطئة لا يمكن للمستلم استرجاع الاسم عبر التطبيق أبدًا.', 'ينطبق إخفاء الهوية على المستخدمين الآخرين، وليس بالضرورة على مسؤولي المنصة المخوّلين أو مزوّدي البنية التحتية، الذين يمكنهم تقنيًا الوصول إلى البيانات المخزنة، مثلًا للاستجابة لطلبات قانونية صحيحة أو التحقيق في إساءة خطيرة.'] },
      { heading: 'كيف نستخدم البيانات', body: ['لإيصال الكنوز وتشغيل لعبة التخمين ومنع الرسائل المزعجة والإساءة ومراجعة البلاغات والحفاظ على أمان الخدمة. لا نبيع البيانات الشخصية ولا نستخدم رسائل أو إشعارات مزيفة لزيادة التفاعل.'] },
      { heading: 'مزوّدو الخدمات', body: ['الاستضافة: [مزوّد الاستضافة، مثل Vercel]. قاعدة البيانات والمصادقة: [مزوّد قاعدة البيانات، مثل Supabase] في منطقة [المنطقة]. التحقق البشري (إن فُعّل): Cloudflare Turnstile.'] },
      { heading: 'الاحتفاظ والحذف', body: ['يستطيع المستلمون حذف أي كنز في أي وقت. حذف حسابك يزيل ملفك الشخصي وكل الكنوز التي استقبلتها نهائيًا. تحتفظ البلاغات بنسخة من الرسالة المُبلَّغ عنها لأغراض الإشراف لمدة [مدة الاحتفاظ].'] },
      { heading: 'حقوقك', body: ['قد تكون لك، حسب مكان إقامتك، حقوق الوصول إلى بياناتك أو تصحيحها أو تصديرها أو حذفها. تواصل معنا عبر [البريد الإلكتروني للتواصل].'] },
      { heading: 'الأطفال', body: ['ThreeKeys غير موجّهة للأطفال دون [الحد الأدنى للعمر، مثل 13 أو 16].'] },
      { heading: 'التواصل', body: ['[اسم الشركة]، [العنوان البريدي]، [البريد الإلكتروني للتواصل].'] },
    ],
  },
}

export default function PrivacyPage() {
  return <LegalLayout doc={doc} />
}
