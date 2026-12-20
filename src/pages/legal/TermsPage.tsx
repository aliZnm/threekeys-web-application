import { LegalLayout, type LegalDoc } from './LegalLayout'

const doc: Record<'en' | 'ar', LegalDoc> = {
  en: {
    title: 'Terms of Service',
    intro: 'These terms govern your use of ThreeKeys, provided by [COMPANY NAME]. They are a template and must be reviewed by a qualified lawyer before launch.',
    sections: [
      { heading: 'Eligibility', body: ['You must be at least [MINIMUM AGE] years old and able to form a binding contract in [JURISDICTION].'] },
      { heading: 'Your account', body: ['Keep your credentials secure. You are responsible for activity on your account. Usernames that impersonate others or infringe rights may be reclaimed.'] },
      { heading: 'Sending treasures', body: ['You may send messages without an account. You must follow the Community Guidelines. You are responsible for what you send. Your name is hidden unless the recipient guesses it, but see the Privacy Policy for the limits of anonymity.'] },
      { heading: 'Prohibited use', body: ['No threats, harassment, hate speech, sexual content involving minors, doxxing, impersonation, spam, scraping, attempts to bypass rate limits or the guessing rules, or attacks on the service.'] },
      { heading: 'Moderation', body: ['We may remove content, block senders, or suspend accounts that violate these terms or the guidelines, and may cooperate with law enforcement where required by law.'] },
      { heading: 'Content license', body: ['You keep ownership of what you write. You grant [COMPANY NAME] a limited license to store and display it to deliver the service.'] },
      { heading: 'Disclaimers and liability', body: ['The service is provided "as is". To the extent permitted by law, [COMPANY NAME] is not liable for indirect or consequential damages. [LIABILITY CAP CLAUSE].'] },
      { heading: 'Changes and termination', body: ['We may update these terms with notice. You may delete your account at any time in Settings.'] },
      { heading: 'Governing law', body: ['These terms are governed by the laws of [JURISDICTION]. Contact: [CONTACT EMAIL].'] },
    ],
  },
  ar: {
    title: 'شروط الخدمة',
    intro: 'تحكم هذه الشروط استخدامك لـ ThreeKeys المقدَّمة من [اسم الشركة]. هذا نموذج ويجب أن يراجعه محامٍ مؤهل قبل الإطلاق.',
    sections: [
      { heading: 'الأهلية', body: ['يجب ألا يقل عمرك عن [الحد الأدنى للعمر] عامًا وأن تكون مؤهلًا لإبرام عقد ملزم في [الولاية القضائية].'] },
      { heading: 'حسابك', body: ['حافظ على أمان بيانات دخولك. أنت مسؤول عن النشاط في حسابك. قد تُسترد أسماء المستخدمين التي تنتحل هوية الآخرين أو تنتهك حقوقهم.'] },
      { heading: 'إرسال الكنوز', body: ['يمكنك إرسال الرسائل دون حساب، ويجب عليك الالتزام بإرشادات المجتمع. أنت مسؤول عمّا ترسله. يبقى اسمك مخفيًا ما لم يخمّنه المستلم، وراجع سياسة الخصوصية لمعرفة حدود إخفاء الهوية.'] },
      { heading: 'الاستخدام المحظور', body: ['يُحظر التهديد والتحرش وخطاب الكراهية والمحتوى الجنسي المتعلق بالقاصرين وكشف المعلومات الشخصية وانتحال الشخصية والرسائل المزعجة وجمع البيانات آليًا ومحاولات تجاوز حدود المعدل أو قواعد التخمين أو مهاجمة الخدمة.'] },
      { heading: 'الإشراف', body: ['يجوز لنا حذف المحتوى أو حظر المُرسِلين أو تعليق الحسابات المخالفة لهذه الشروط أو الإرشادات، والتعاون مع جهات إنفاذ القانون حيث يقتضي القانون ذلك.'] },
      { heading: 'ترخيص المحتوى', body: ['تحتفظ بملكية ما تكتبه، وتمنح [اسم الشركة] ترخيصًا محدودًا لتخزينه وعرضه لتقديم الخدمة.'] },
      { heading: 'إخلاء المسؤولية', body: ['تُقدَّم الخدمة "كما هي". وبالقدر الذي يسمح به القانون لا تتحمل [اسم الشركة] المسؤولية عن الأضرار غير المباشرة. [بند حد المسؤولية].'] },
      { heading: 'التعديل والإنهاء', body: ['قد نحدّث هذه الشروط مع إشعار مسبق. يمكنك حذف حسابك في أي وقت من الإعدادات.'] },
      { heading: 'القانون الحاكم', body: ['تخضع هذه الشروط لقوانين [الولاية القضائية]. للتواصل: [البريد الإلكتروني للتواصل].'] },
    ],
  },
}

export default function TermsPage() {
  return <LegalLayout doc={doc} />
}
