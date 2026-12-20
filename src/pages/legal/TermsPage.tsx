import { LegalLayout, type LegalDoc } from './LegalLayout'

const doc: Record<'en' | 'ar', LegalDoc> = {
  en: {
    title: 'Terms of Service',
    intro: 'These terms govern your use of ThreeKeys, provided by [COMPANY NAME]. They are a template and must be reviewed by a qualified lawyer before launch.',
    sections: [
      { heading: 'Eligibility', body: ['You must be at least [MINIMUM AGE] years old and able to form a binding contract in [JURISDICTION].'] },
      { heading: 'No accounts', body: ['ThreeKeys has no accounts. Your keys and the treasures you wrote are tied to an anonymous session in your browser; if you clear it, they cannot be recovered.'] },
      { heading: 'Writing treasures', body: ['Treasures are public: anyone can read them. You must follow the Community Guidelines and you are responsible for what you write. Your name is hidden unless a visitor guesses it, but see the Privacy Policy for the limits of anonymity.'] },
      { heading: 'Prohibited use', body: ['No threats, harassment, hate speech, sexual content involving minors, doxxing, impersonation, spam, scraping, attempts to bypass rate limits or the guessing rules, or attacks on the service.'] },
      { heading: 'Removal', body: ['Treasures reported by three different visitors are removed automatically. We may also remove content that violates these terms or the guidelines, and may cooperate with law enforcement where required by law.'] },
      { heading: 'Content license', body: ['You keep ownership of what you write. You grant [COMPANY NAME] a limited license to store and display it to deliver the service.'] },
      { heading: 'Disclaimers and liability', body: ['The service is provided "as is". To the extent permitted by law, [COMPANY NAME] is not liable for indirect or consequential damages. [LIABILITY CAP CLAUSE].'] },
      { heading: 'Changes', body: ['We may update these terms with notice on this page.'] },
      { heading: 'Governing law', body: ['These terms are governed by the laws of [JURISDICTION]. Contact: [CONTACT EMAIL].'] },
    ],
  },
  ar: {
    title: 'شروط الخدمة',
    intro: 'تحكم هذه الشروط استخدامك لـ ThreeKeys المقدَّمة من [اسم الشركة]. هذا نموذج ويجب أن يراجعه محامٍ مؤهل قبل الإطلاق.',
    sections: [
      { heading: 'الأهلية', body: ['يجب ألا يقل عمرك عن [الحد الأدنى للعمر] عامًا وأن تكون مؤهلًا لإبرام عقد ملزم في [الولاية القضائية].'] },
      { heading: 'لا توجد حسابات', body: ['لا تحتوي ThreeKeys على حسابات. ترتبط مفاتيحك والكنوز التي كتبتها بجلسة مجهولة في متصفحك، وإذا مسحتها فلا يمكن استعادتها.'] },
      { heading: 'كتابة الكنوز', body: ['الكنوز عامة ويستطيع أي شخص قراءتها. يجب عليك الالتزام بإرشادات المجتمع وأنت مسؤول عمّا تكتبه. يبقى اسمك مخفيًا ما لم يخمّنه زائر، وراجع سياسة الخصوصية لمعرفة حدود إخفاء الهوية.'] },
      { heading: 'الاستخدام المحظور', body: ['يُحظر التهديد والتحرش وخطاب الكراهية والمحتوى الجنسي المتعلق بالقاصرين وكشف المعلومات الشخصية وانتحال الشخصية والرسائل المزعجة وجمع البيانات آليًا ومحاولات تجاوز حدود المعدل أو قواعد التخمين أو مهاجمة الخدمة.'] },
      { heading: 'الإزالة', body: ['تُزال تلقائيًا الكنوز التي يبلّغ عنها ثلاثة زوار مختلفين. ويجوز لنا أيضًا حذف المحتوى المخالف لهذه الشروط أو الإرشادات، والتعاون مع جهات إنفاذ القانون حيث يقتضي القانون ذلك.'] },
      { heading: 'ترخيص المحتوى', body: ['تحتفظ بملكية ما تكتبه، وتمنح [اسم الشركة] ترخيصًا محدودًا لتخزينه وعرضه لتقديم الخدمة.'] },
      { heading: 'إخلاء المسؤولية', body: ['تُقدَّم الخدمة "كما هي". وبالقدر الذي يسمح به القانون لا تتحمل [اسم الشركة] المسؤولية عن الأضرار غير المباشرة. [بند حد المسؤولية].'] },
      { heading: 'التعديل', body: ['قد نحدّث هذه الشروط مع إشعار في هذه الصفحة.'] },
      { heading: 'القانون الحاكم', body: ['تخضع هذه الشروط لقوانين [الولاية القضائية]. للتواصل: [البريد الإلكتروني للتواصل].'] },
    ],
  },
}

export default function TermsPage() {
  return <LegalLayout doc={doc} />
}
