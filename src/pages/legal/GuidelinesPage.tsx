import { LegalLayout, type LegalDoc } from './LegalLayout'

const doc: Record<'en' | 'ar', LegalDoc> = {
  en: {
    title: 'Community Guidelines',
    intro: 'ThreeKeys is for curiosity, kindness and playful mystery. Anonymity is a privilege: please do not use it to hurt people.',
    sections: [
      { heading: 'Never allowed', body: ['Threats of violence or harm, harassment or bullying, hate speech, sexual content sent to people who did not ask for it, anything sexualising minors, sharing someone\'s private information, encouraging self-harm, and spam or scams.'] },
      { heading: 'No impersonation', body: ['Do not type someone else\'s name as your own to frame them or trick readers. The sender name should be the name the recipient knows you by.'] },
      { heading: 'Be thoughtful', body: ['Compliments, memories, confessions and inside jokes make the best treasures. If a message would hurt to receive with your name on it, do not send it anonymously.'] },
      { heading: 'Tools for everyone', body: ['Anyone can report a treasure. The writer can delete their own treasure from the same browser.'] },
      { heading: 'Enforcement', body: ['When three different visitors report a treasure, it is removed automatically. Serious threats may be reported to the authorities where the law requires.'] },
      { heading: 'Need help?', body: ['If you feel unsafe, contact local emergency services. For self-harm concerns please reach out to a local helpline. To contact the ThreeKeys team: [CONTACT EMAIL].'] },
    ],
  },
  ar: {
    title: 'إرشادات المجتمع',
    intro: 'ThreeKeys مكان للفضول واللطف والغموض المرح. إخفاء الهوية امتياز، فلا تستخدمه لإيذاء الآخرين.',
    sections: [
      { heading: 'ممنوع دائمًا', body: ['التهديد بالعنف أو الأذى، والتحرش أو التنمر، وخطاب الكراهية، وإرسال محتوى جنسي لمن لم يطلبه، وأي محتوى يستغل القاصرين، ونشر المعلومات الخاصة بالآخرين، والتشجيع على إيذاء النفس، والرسائل المزعجة أو الاحتيال.'] },
      { heading: 'لا لانتحال الشخصية', body: ['لا تكتب اسم شخص آخر على أنه اسمك لتوريطه أو خداع القرّاء. يجب أن يكون اسم المُرسِل هو الاسم الذي يعرفك به المستلم.'] },
      { heading: 'كن مراعيًا', body: ['المديح والذكريات والاعترافات والنكات الخاصة تصنع أجمل الكنوز. إن كانت الرسالة ستؤذي لو وصلت باسمك، فلا ترسلها مجهولة.'] },
      { heading: 'أدوات للجميع', body: ['يستطيع أي شخص الإبلاغ عن كنز. ويستطيع الكاتب حذف كنزه من المتصفح نفسه.'] },
      { heading: 'التطبيق', body: ['عندما يبلّغ ثلاثة زوار مختلفين عن كنز، يُزال تلقائيًا. وقد يُبلَّغ عن التهديدات الخطيرة للسلطات حيث يقتضي القانون.'] },
      { heading: 'هل تحتاج إلى مساعدة؟', body: ['إن شعرت بعدم الأمان فتواصل مع خدمات الطوارئ المحلية. وفي حالات القلق من إيذاء النفس تواصل مع خط مساعدة محلي. للتواصل مع فريق ThreeKeys: [البريد الإلكتروني للتواصل].'] },
    ],
  },
}

export default function GuidelinesPage() {
  return <LegalLayout doc={doc} isTemplate={false} />
}
