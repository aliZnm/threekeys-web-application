import { LegalLayout, type LegalDoc } from './LegalLayout'

const doc: Record<'en' | 'ar', LegalDoc> = {
  en: {
    title: 'Privacy Policy',
    intro:
      'This policy explains what ThreeKeys ("we"), operated by [COMPANY NAME], collects and why. It is a template and must be reviewed for your jurisdiction ([JURISDICTION]) before launch.',
    sections: [
      { heading: 'No accounts', body: ['ThreeKeys has no accounts, emails or passwords. When you first write, open, guess or report, your browser gets an anonymous session from our authentication provider: a random ID kept in your browser so the wall remembers your keys. Clearing your browser data or using a private window starts a new session, and the old one cannot be recovered.'] },
      { heading: 'What we store when you write', body: ['The name of the person the treasure is for, the message, the optional clue, the chest design, the sender name you typed, and the anonymous session ID that wrote it. The sender name is kept in a protected table that no visitor can read; it is shown to a visitor only after they guess it correctly.', 'We also store, per session, which treasures you opened, how many keys you used, and any reports you made. Short-lived rate-limit records help stop spam.'] },
      { heading: 'Anonymity and its limits', body: ['Sender names are hidden from every other visitor unless that visitor guesses correctly within their three keys. After three wrong guesses that visitor can never see the name through the app.', 'Because there are no accounts, someone who starts a new browser session gets three new keys. Anonymity applies to other users, not necessarily to authorised platform administrators or our infrastructure providers, who could technically access stored data, for example to respond to valid legal requests or investigate serious abuse.'] },
      { heading: 'How we use data', body: ['To show the wall, run the guessing game, prevent spam and abuse, and remove reported treasures. We do not sell personal data and we do not use fake messages or notifications to drive engagement.'] },
      { heading: 'Service providers', body: ['Hosting: [HOSTING PROVIDER, e.g. Vercel]. Database and authentication: [DATABASE PROVIDER, e.g. Supabase] in region [REGION]. Each processes data under its own terms.'] },
      { heading: 'Retention and deletion', body: ['The writer of a treasure can delete it from the same browser session at any time. A treasure reported by three different visitors is removed automatically, together with its hidden name and everyone\'s guesses.'] },
      { heading: 'Your rights', body: ['Depending on where you live you may have rights to access, correct, export or delete your data. Contact [CONTACT EMAIL].'] },
      { heading: 'Children', body: ['ThreeKeys is not intended for children under [MINIMUM AGE, e.g. 13 or 16].'] },
      { heading: 'Contact', body: ['[COMPANY NAME], [POSTAL ADDRESS], [CONTACT EMAIL].'] },
    ],
  },
  ar: {
    title: 'سياسة الخصوصية',
    intro: 'توضح هذه السياسة ما تجمعه ThreeKeys ("نحن")، التي تديرها [اسم الشركة]، ولماذا. هذا نموذج ويجب مراجعته وفق الولاية القضائية ([الولاية القضائية]) قبل الإطلاق.',
    sections: [
      { heading: 'لا توجد حسابات', body: ['لا تحتوي ThreeKeys على حسابات أو بريد إلكتروني أو كلمات مرور. عندما تكتب أو تفتح أو تخمّن أو تبلّغ لأول مرة، يحصل متصفحك على جلسة مجهولة من مزوّد المصادقة: معرّف عشوائي يُحفظ في متصفحك ليتذكر الحائط مفاتيحك. مسح بيانات المتصفح أو استخدام نافذة خاصة يبدأ جلسة جديدة، ولا يمكن استعادة الجلسة القديمة.'] },
      { heading: 'ما نخزّنه عندما تكتب', body: ['اسم الشخص الموجّه إليه الكنز، والرسالة، والتلميح الاختياري، وتصميم الصندوق، واسم المُرسِل الذي كتبته، ومعرّف الجلسة المجهولة التي كتبته. يُحفظ اسم المُرسِل في جدول محمي لا يستطيع أي زائر قراءته، ولا يظهر للزائر إلا بعد تخمينه بشكل صحيح.', 'نخزّن أيضًا لكل جلسة الكنوز التي فتحتها وعدد المفاتيح التي استخدمتها والبلاغات التي قدّمتها. وتساعد سجلات قصيرة الأمد لتحديد المعدل على منع الرسائل المزعجة.'] },
      { heading: 'إخفاء الهوية وحدوده', body: ['تُخفى أسماء المُرسِلين عن كل زائر آخر ما لم يخمّن ذلك الزائر الاسم بشكل صحيح خلال مفاتيحه الثلاثة. بعد ثلاثة تخمينات خاطئة لا يمكن لذلك الزائر رؤية الاسم عبر التطبيق أبدًا.', 'لعدم وجود حسابات، من يبدأ جلسة متصفح جديدة يحصل على ثلاثة مفاتيح جديدة. ينطبق إخفاء الهوية على المستخدمين الآخرين، وليس بالضرورة على مسؤولي المنصة المخوّلين أو مزوّدي البنية التحتية، الذين يمكنهم تقنيًا الوصول إلى البيانات المخزنة، مثلًا للاستجابة لطلبات قانونية صحيحة أو التحقيق في إساءة خطيرة.'] },
      { heading: 'كيف نستخدم البيانات', body: ['لعرض الحائط وتشغيل لعبة التخمين ومنع الرسائل المزعجة والإساءة وإزالة الكنوز المُبلَّغ عنها. لا نبيع البيانات الشخصية ولا نستخدم رسائل أو إشعارات مزيفة لزيادة التفاعل.'] },
      { heading: 'مزوّدو الخدمات', body: ['الاستضافة: [مزوّد الاستضافة، مثل Vercel]. قاعدة البيانات والمصادقة: [مزوّد قاعدة البيانات، مثل Supabase] في منطقة [المنطقة].'] },
      { heading: 'الاحتفاظ والحذف', body: ['يستطيع كاتب الكنز حذفه من جلسة المتصفح نفسها في أي وقت. الكنز الذي يبلّغ عنه ثلاثة زوار مختلفين يُزال تلقائيًا مع اسمه المخفي وتخمينات الجميع.'] },
      { heading: 'حقوقك', body: ['قد تكون لك، حسب مكان إقامتك، حقوق الوصول إلى بياناتك أو تصحيحها أو تصديرها أو حذفها. تواصل معنا عبر [البريد الإلكتروني للتواصل].'] },
      { heading: 'الأطفال', body: ['ThreeKeys غير موجّهة للأطفال دون [الحد الأدنى للعمر، مثل 13 أو 16].'] },
      { heading: 'التواصل', body: ['[اسم الشركة]، [العنوان البريدي]، [البريد الإلكتروني للتواصل].'] },
    ],
  },
}

export default function PrivacyPage() {
  return <LegalLayout doc={doc} />
}
