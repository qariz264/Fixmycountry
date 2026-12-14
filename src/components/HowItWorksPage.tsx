import React from 'react';
import {
  Camera,
  Building2,
  EyeOff,
  CheckCircle2,
  ArrowRight,
  Lock,
  Users,
  ShieldCheck
} from 'lucide-react';
import { TAB_TO_PATH } from '../data/seoRoutes';

interface HowItWorksPageProps {
  language: 'en' | 'sw';
  onNavigate: (tab: string) => void;
  openReportModal: () => void;
}

export const HowItWorksPage: React.FC<HowItWorksPageProps> = ({
  language,
  onNavigate,
  openReportModal
}) => {
  const isSw = language === 'sw';

  const steps = [
    {
      num: '01',
      icon: Camera,
      title: isSw ? 'Piga Picha na Eleza Tatizo' : 'Capture the Issue & Location',
      summary: isSw
        ? 'Pakia picha halisi kutoka kwenye kifaa chako, chagua kaunti na mtaa au tumia GPS, na uongeze maelezo mafupi.'
        : 'Upload a clear photo from your device, select your county and ward or drop a GPS pin, and describe what is broken.',
      detail: isSw
        ? 'Hulazimiki kuunda akaunti kabla ya kuripoti. AI husaidia kupanga aina ya kero na kupendekeza kiwango cha dharura.'
        : 'No account is required to file a report. FixMyCountry automatically classifies the category and urgency from your photo and description.'
    },
    {
      num: '02',
      icon: EyeOff,
      title: isSw ? 'Chagua Kiwango Chako cha Faragha' : 'Choose Your Privacy & Anonymity Level',
      summary: isSw
        ? 'Ripoti hadharani kwa jina lako, ficha utambulisho wako kwenye ripoti ya umma, au tumia Lango la Siri kwa visa nyeti.'
        : 'Submit publicly under your name, toggle "Submit Anonymously" to hide your identity, or route high-risk cases through the Confidential Portal.',
      detail: isSw
        ? 'Ripoti za ukatili, watoto au ukatili wa polisi hazionekani kwenye orodha ya umma na hufuatiliwa kwa msimbo wako binafsi pekee.'
        : 'Sensitive disclosures (such as GBV, child protection, or corruption whistleblowing) isolate or strip your identity before storage and provide a private tracking code.'
    },
    {
      num: '03',
      icon: Building2,
      title: isSw ? 'Uelekezaji kwa Mamlaka Husika' : 'Direct Statutory Authority Routing',
      summary: isSw
        ? 'Mfumo unatambua wakala husika (kama KeNHA, KURA, KeRRA, KPLC au Serikali ya Kaunti) na kuandaa barua rasmi.'
        : 'The platform matches your case to the responsible agency—such as KeNHA, KURA, KeRRA, Kenya Power, Water Utilities, or County Government—and drafts a formal letter.',
      detail: isSw
        ? 'Unaweza kutazama, kunakili, au kutuma lalamiko hilo rasmi kwa Kiingereza au Kiswahili moja kwa moja kwa ofisi husika.'
        : 'Every report generates bilingual English and Kiswahili complaint text ready to copy, download, or send directly to the matched authority desk.'
    },
    {
      num: '04',
      icon: CheckCircle2,
      title: isSw ? 'Ufuatiliaji wa Jamii na Uthibitisho wa AI' : 'Community Confirmation & Verified Repair',
      summary: isSw
        ? 'Wakazi wengine wanaweza kubofya "Nimeathiriwa Pia", na kesi hufungwa tu baada ya picha mpya ya eneo lililorekebishwa kuthibitishwa.'
        : 'Neighbors can co-sign impact with "I\'m Affected Too", and cases can only be marked Resolved after uploading a repair photo verified by AI.',
      detail: isSw
        ? 'Picha za uthibitisho hubaki hadharani kwa siku 3 baada ya utatuzi ili jamii iweze kukagua ubora wa kazi.'
        : 'Resolution proof photos remain publicly visible for 3 days after completion so the community can inspect the completed repair.'
    }
  ];

  const protections = [
    {
      icon: Lock,
      title: isSw ? 'Hulazimiki Kujisajili' : 'Zero Mandatory Sign-Up',
      body: isSw
        ? 'Unaweza kuripoti kero na kufuatilia hatua bila kufungua akaunti wala kutoa namba ya simu.'
        : 'Report public issues and view progress without creating an account or sharing personal contact details.'
    },
    {
      icon: ShieldCheck,
      title: isSw ? 'Hakuna Kufutwa kiholela' : 'Evidence Integrity',
      body: isSw
        ? 'Picha zote zilizopakiwa hubaki salama hadi tatizo litatuliwe na kuthibitishwa au liondolewe na msimamizi.'
        : 'Uploaded evidence stays intact throughout the investigation and cannot be falsely marked fixed without after-repair photo verification.'
    },
    {
      icon: Users,
      title: isSw ? 'Uwazi wa Kaunti 47' : 'All 47 Counties',
      body: isSw
        ? 'Kila kaunti nchini Kenya inaunganishwa na mamlaka za kitaifa na kaunti pamoja na takwimu za utendaji.'
        : 'Built for residents across every ward and county in Kenya with full English and Kiswahili support.'
    }
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-14">
      {/* Header */}
      <header className="space-y-5 border-b border-slate-200 pb-10">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <span>{isSw ? 'Mwongozo wa Mtumiaji' : 'Platform Guide'}</span>
          <span aria-hidden="true">·</span>
          <span>{isSw ? 'Hatua 4 Rahisi' : 'Four-Step Civic Workflow'}</span>
          <span aria-hidden="true">·</span>
          <span>{isSw ? 'Bila Malipo kwa Wananchi' : 'Free Public Utility'}</span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-bold font-serif text-slate-900 leading-tight max-w-3xl text-balance">
          {isSw
            ? 'Jinsi FixMyCountry inavyobadilisha ripoti yako kuwa hatua halisi.'
            : 'How FixMyCountry turns a citizen report into verified public action.'}
        </h1>

        <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
          {isSw
            ? 'Kuanzia kupiga picha ya shimo barabarani au bomba lililopasuka hadi kuelekeza malalamiko kwa mamlaka husika na kuthibitisha matengenezo.'
            : 'From snapping a photo of a broken road, burst pipe, or uncollected waste to routing an official bilingual complaint and verifying the repair.'}
        </p>

        <div className="pt-2 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={openReportModal}
            className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2"
          >
            <span>{isSw ? 'Anza Kuripoti Sasa' : 'Report an Issue'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <a
            href={TAB_TO_PATH.anonymous}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                e.preventDefault();
                onNavigate('anonymous');
              }
            }}
            className="px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            {isSw ? 'Lango la Ripoti za Siri' : 'Confidential Reporting'}
          </a>
        </div>
      </header>

      {/* 4 Detailed Steps */}
      <section className="divide-y divide-slate-200 border-b border-slate-200">
        {steps.map((step) => {
          const Icon = step.icon;
          return (
            <div
              key={step.num}
              className="py-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-start"
            >
              <div className="md:col-span-4 flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200/70 text-teal-700 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <span className="block text-xs font-mono font-bold text-teal-700 tabular-nums">
                    {isSw ? `Hatua ${step.num}` : `Step ${step.num}`}
                  </span>
                  <h2 className="text-lg font-bold font-serif text-slate-900">
                    {step.title}
                  </h2>
                </div>
              </div>

              <div className="md:col-span-8 space-y-2">
                <p className="text-sm font-medium text-slate-800 leading-relaxed">
                  {step.summary}
                </p>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {step.detail}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      {/* Key Safeguards */}
      <section className="space-y-6">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            {isSw ? 'Ulinzi na Uwazi' : 'Safeguards & Reliability'}
          </p>
          <h2 className="text-2xl font-bold font-serif text-slate-900">
            {isSw ? 'Kwa nini wananchi wanaweza kuamini mfumo huu' : 'Built around citizen safety and public accountability'}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {protections.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5"
              >
                <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-teal-700">
                  <Icon className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.body}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
