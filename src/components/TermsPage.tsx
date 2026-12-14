import React from 'react';
import { ShieldCheck, EyeOff, Lock, ArrowRight, AlertTriangle } from 'lucide-react';
import { TAB_TO_PATH } from '../data/seoRoutes';

interface TermsPageProps {
  language: 'en' | 'sw';
  onNavigate: (tab: string) => void;
}

export const TermsPage: React.FC<TermsPageProps> = ({ language, onNavigate }) => {
  const isSw = language === 'sw';

  const sections = isSw
    ? [
        {
          id: 'acceptance',
          title: '01. Kukubali Masharti na Madhumuni ya Jukwaa',
          body: [
            'Kwa kutumia FixMyCountry ("Jukwaa"), unakubali kufuata Masharti na Vigezo hivi. FixMyCountry ni huduma huru ya kiraia iliyoundwa kusaidia wakazi nchini Kenya kurekodi matatizo ya miundombinu na huduma za umma na kuyafikisha kwa mamlaka husika.',
            'Unakubali kutotumia jukwaa hili kuchapisha taarifa za uongo kwa makusudi, kashfa za kibinafsi zisizo na msingi, matamshi ya chuki, maudhui ya ngono au unyanyasaji, au nyaraka zinazokiuka sheria za Jamhuri ya Kenya.'
          ]
        },
        {
          id: 'submissions',
          title: '02. Ripoti za Watumiaji, Picha na Uthibitishaji wa Utatuzi',
          body: [
            'Unapowasilisha ripoti ya umma, unathibitisha kuwa maelezo na picha unazopakia ni sahihi kwa kadri ya ufahamu wako na unatoa idhini kwa FixMyCountry kuzionyesha hadharani kwa ajili ya uwazi na hatua za mamlaka.',
            'Ili kuzuia ripoti kufungwa kimakosa, kubadilisha hali ya lalamiko kuwa "Limetatuliwa" kunahitaji kupakia picha mpya inayothibitisha ukarabati na kufaulu ukaguzi wa AI kabla ya kusasishwa kwenye mfumo.'
          ]
        },
        {
          id: 'data-protection',
          title: '03. Jinsi Taarifa za Mtumiaji Zinavyolindwa',
          body: [
            'Ukusanyaji Mdogo wa Data: Unaweza kutazama daftari la umma na kuripoti matatizo bila lazima ya kufungua akaunti. Ukijisajili kwa Google Sign-In, tunahifadhi tu jina lako la kuonyesha na kitambulisho cha akaunti pale unapochagua kuripoti bila kuficha jina.',
            'Usimbaji na Sheria za Usalama: Mawasiliano yote kati ya kivinjari chako na hifadhidata yanalindwa kwa itifaki ya HTTPS/TLS. Kila rekodi hupitia ukaguzi wa sheria za usalama za Firestore ili kuzuia mabadiliko yasiyoidhinishwa au upatikanaji wa data ya siri.',
            'Hatutoi Data kwa Wauzaji: FixMyCountry haiuzi, haikodishi, wala haibadilishani taarifa binafsi za wananchi kwa kampuni za matangazo au madalali wa data.',
            'Muda wa Kuhifadhi Picha: Picha na ripoti za umma ambazo hazijatatuliwa hubaki wazi hadi zitatuliwe au ziondolewe na msimamizi kutokana na ukiukaji wa masharti. Ripoti zilizotatuliwa na picha zake huondolewa moja kwa moja baada ya siku 3 ili kulinda faragha ya eneo na nafasi ya hifadhi.'
          ]
        },
        {
          id: 'anonymity',
          title: '04. Haki ya Kutokutambulika na Ulinzi wa Visa Nyeti',
          body: [
            'Watuniaji wana uhuru kamili wa kuchagua kutokutambulika wanapowasilisha ripoti au kutoa ushahidi wa visa nyeti:',
            '• Kutokutambulika kwenye Ripoti za Umma: Kwenye fomu ya kawaida ya ripoti, unaweza kuchagua "Ripoti bila jina" ili kuondoa jina lako, barua pepe na picha ya wasifu kwenye ripoti itakayoonekana hadharani.',
            '• Visa Nyeti vya Siri (Confidential Protection): Ripoti za unyanyasaji wa kijinsia (GBV), ulinzi wa watoto, ukatili wa majumbani, usafirishaji haramu wa binadamu, au ukatili wa polisi huhifadhiwa kwenye mkusanyiko maalum usioweza kuonekana kwenye mlisho wa umma, ramani, au orodha ya kawaida. Unapewa nambari ya siri ya ufuatiliaji (mfano CONF-XXXXXX) ambayo wewe pekee unapaswa kuitunza.',
            '• Ufichuzi wa Ufisadi: Ripoti za rushwa, hongo, udanganyifu wa ununuzi au unyakuzi wa ardhi hufuta kiotomatiki utambulisho wa mripoti na kuyaonyesha malalamiko hayo kama "Anonymous Whistleblower" huku zikielekezwa kwa mamlaka za uangalizi.'
          ]
        },
        {
          id: 'emergency-ai',
          title: '05. Zana za AI, Uelekezaji wa Mamlaka na Dharura',
          body: [
            'FixMyCountry hutumia AI kusaidia kuchambua picha, kupendekeza mamlaka sahihi, na kuhakiki uthibitisho wa utatuzi. Hata hivyo, mfumo huu hauwakilishi wakala wowote wa serikali na hauwezi kuchukua nafasi ya huduma za dharura.',
            'Katika hatari ya haraka ya maisha, uhalifu unaoendelea au dharura ya matibabu, tafadhali piga namba za dharura za Kenya moja kwa moja: Polisi 999 / 112, Msaada wa Watoto 116, au Msaada wa GBV 1195.'
          ]
        },
        {
          id: 'moderation',
          title: '06. Usimamizi wa Maudhui na Marekebisho ya Masharti',
          body: [
            'Wasimamizi walioidhinishwa wanaweza kufuta au kuweka alama ripoti zinazokiuka masharti haya, zinazotishia usalama wa mtu binafsi, au zilizopitwa na muda kulingana na sera ya siku 3 baada ya utatuzi.',
            'Masharti haya yanaweza kusasishwa mara kwa mara ili kuimarisha ulinzi wa data. Kuendelea kutumia jukwaa baada ya mabadiliko kunamaanisha unakubali masharti mapya.'
          ]
        }
      ]
    : [
        {
          id: 'acceptance',
          title: '01. Acceptance & Platform Purpose',
          body: [
            'By accessing or submitting content to FixMyCountry ("the Platform"), you agree to these Terms and Conditions. FixMyCountry is an independent civic transparency tool built to help residents in Kenya document public infrastructure defects and route formal complaints to responsible authorities.',
            'You agree not to submit knowingly fabricated claims, targeted harassment, hate speech, non-consensual private imagery, or unlawful content. Accounts or submissions violating public safety or Kenyan law may be removed by authorized administrators.'
          ]
        },
        {
          id: 'submissions',
          title: '02. User Submissions, Photos & Resolution Verification',
          body: [
            'When you submit a public civic report, you confirm that your description and uploaded photos accurately represent the condition observed, and you grant FixMyCountry permission to publish non-confidential report details to enable community corroboration and official action.',
            'To prevent premature or false case closures, marking any complaint as Resolved requires uploading a clear resolution photograph that passes AI visual verification confirming the reported issue has been addressed.'
          ]
        },
        {
          id: 'data-protection',
          title: '03. How User Data Is Protected',
          body: [
            'Data Minimization: You can browse public reports and file infrastructure complaints without registering an account. If you choose to sign in with Google, only your basic display profile is stored when attributing non-anonymous public submissions.',
            'Encrypted Transport & Strict Access Rules: All communication between your device and our cloud infrastructure is encrypted in transit over HTTPS/TLS. Every database read and write is governed by strict Firestore security rules that enforce field validation, prevent public listing of confidential records, and restrict administrative deletions to verified administrators.',
            'No Commercial Data Brokering: FixMyCountry does not sell, rent, or trade citizen identities, contact details, or uploaded evidence to advertisers or commercial third parties.',
            'Photo Retention Lifecycle: Unresolved public reports and their uploaded evidence photos remain stored and visible until resolved or removed by an administrator. Once marked Resolved with AI-verified photo evidence, reports and images remain publicly visible for 3 days for community audit before scheduled removal.'
          ]
        },
        {
          id: 'anonymity',
          title: '04. Choice of Anonymity & Sensitive Case Protections',
          body: [
            'Citizens always retain the choice to stay anonymous, especially when reporting sensitive, high-risk, or corruption-related matters:',
            '• Standard Public Anonymity: Within the public reporting form, you may enable "Submit Anonymously" at any time so your personal name, username, and account details are stripped prior to storage and replaced with an anonymous label.',
            '• Confidential Non-Public Portal (Sensitive Cases): Reports involving Sexual Assault & GBV, Child Abuse & Protection, Domestic Violence, Human Trafficking, or Police Brutality & Extortion are routed into a separate confidential store (`confidentialReports`) that cannot be listed publicly, never appears on the public feed or map, and can only be queried with the private CONF-XXXXXX tracking code issued to you upon submission.',
            '• Public Whistleblower Redaction: Reports involving Corruption & Graft, Bribery, Procurement Fraud, or Land Grabbing automatically redact all reporter identifiers to "Anonymous Whistleblower" before saving while forwarding oversight summaries toward bodies such as EACC, DCI, and the Office of the Auditor General.'
          ]
        },
        {
          id: 'emergency-ai',
          title: '05. AI Assistance, Routing & Emergency Disclaimer',
          body: [
            'Automated authority matching, Fixy AI guidance, and photo resolution checks are decision-support tools provided on an "as-is" basis. FixMyCountry is not a government agency and does not guarantee response timelines from external county or national authorities.',
            'FixMyCountry is not an emergency dispatch service. For immediate threats to life, active crime, or medical/protection emergencies, contact official Kenyan hotlines directly: Police 999 / 112, Childline Kenya 116, or the National GBV Helpline 1195.'
          ]
        },
        {
          id: 'moderation',
          title: '06. Moderation, Liability & Updates',
          body: [
            'Verified platform administrators reserve the right to flag spam, remove unsafe or unlawful uploads, and enforce the 3-day post-resolution retention policy.',
            'We may revise these Terms & Conditions as the platform evolves to strengthen citizen privacy and legal compliance. Continued use of the platform constitutes acceptance of any updated terms.'
          ]
        }
      ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      {/* Header */}
      <header className="space-y-4 border-b border-slate-200 pb-8">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <span>{isSw ? 'Masharti na Faragha' : 'Terms & Conditions'}</span>
          <span aria-hidden="true">·</span>
          <span>{isSw ? 'Ilisasishwa Desemba 2026' : 'Effective December 2026'}</span>
          <span aria-hidden="true">·</span>
          <span>{isSw ? 'Jamhuri ya Kenya' : 'Republic of Kenya'}</span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-bold font-serif text-slate-900 max-w-3xl text-balance">
          {isSw
            ? 'Masharti ya Matumizi, Ulinzi wa Data na Faragha ya Mtoa Taarifa'
            : 'Terms of Service, Data Protection & Reporter Anonymity Charter'}
        </h1>

        <p className="text-base text-slate-600 max-w-2xl leading-relaxed">
          {isSw
            ? 'Mwongozo huu unaeleza haki zako, wajibu wako unaporipoti kero, jinsi data yako inavyolindwa, na chaguo la kuripoti bila kutambulika katika visa nyeti.'
            : 'This charter outlines your rights and responsibilities when using FixMyCountry, explains how your data is protected, and details your anonymity protections for sensitive and whistleblower reports.'}
        </p>
      </header>

      {/* Two-Column Asymmetric Layout: Margin Navigation + Reading Prose */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-6">
          <nav aria-label="Terms sections" className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {isSw ? 'Yaliyomo' : 'Sections'}
            </h2>
            <ul className="space-y-2">
              {sections.map((sec) => (
                <li key={sec.id}>
                  <a
                    href={`#terms-${sec.id}`}
                    className="text-xs font-semibold text-slate-700 hover:text-teal-700 transition-colors block leading-snug"
                  >
                    {sec.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* Key Privacy Highlights Summary */}
          <div className="bg-slate-100/70 border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
              <span>{isSw ? 'Ahadi Zetu Kuu za Faragha' : 'Core Privacy Guarantees'}</span>
            </div>
            <ul className="space-y-2 text-xs text-slate-600 leading-relaxed">
              <li className="flex items-start gap-2">
                <Lock className="w-3.5 h-3.5 text-teal-700 mt-0.5 shrink-0" />
                <span>
                  {isSw
                    ? 'Visa nyeti havionyeshwi kwenye mlisho wa umma.'
                    : 'Confidential sensitive cases never appear in the public feed.'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <EyeOff className="w-3.5 h-3.5 text-teal-700 mt-0.5 shrink-0" />
                <span>
                  {isSw
                    ? 'Unaweza kuchagua kutokutambulika kwenye ripoti yoyote.'
                    : 'Anonymity is selectable on public and whistleblower filings.'}
                </span>
              </li>
            </ul>
            <div className="pt-2 border-t border-slate-200 flex flex-col gap-2">
              <a
                href={TAB_TO_PATH.about}
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                    e.preventDefault();
                    onNavigate('about');
                  }
                }}
                className="text-xs font-semibold text-teal-800 hover:underline inline-flex items-center gap-1"
              >
                <span>{isSw ? 'Soma Kuhusu Sisi' : 'About FixMyCountry'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
              <a
                href={TAB_TO_PATH.anonymous}
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                    e.preventDefault();
                    onNavigate('anonymous');
                  }
                }}
                className="text-xs font-semibold text-slate-800 hover:underline inline-flex items-center gap-1"
              >
                <span>{isSw ? 'Nenda Lango la Siri' : 'Open Confidential Portal'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </aside>

        <div className="lg:col-span-8 space-y-10 max-w-prose">
          {sections.map((sec) => (
            <section
              key={sec.id}
              id={`terms-${sec.id}`}
              className="scroll-mt-24 space-y-3 border-b border-slate-200 pb-8 last:border-b-0"
            >
              <h2 className="text-xl font-bold font-serif text-slate-900">{sec.title}</h2>
              <div className="space-y-3 text-sm sm:text-[15px] text-slate-700 leading-relaxed">
                {sec.body.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            </section>
          ))}

          {/* Emergency Notice Box */}
          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-5 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs sm:text-sm text-amber-950 leading-relaxed">
              <p className="font-bold">
                {isSw ? 'Ujumbe wa Dharura' : 'Emergency & Immediate Safety Notice'}
              </p>
              <p>
                {isSw
                  ? 'Ikiwa uko hatarini sasa hivi, piga simu kwa Polisi (999 / 112), Childline (116), au GBV Helpline (1195) kabla au sambamba na kuwasilisha ripoti hapa.'
                  : 'If anyone is in immediate danger, contact Kenyan emergency services directly on 999 / 112, Childline Kenya on 116, or the National GBV Helpline on 1195 before or alongside filing a confidential case here.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
