import React from 'react';
import {
  ShieldCheck,
  EyeOff,
  Lock,
  ArrowRight,
  FileText,
  Scale,
  Building2,
  Camera
} from 'lucide-react';
import { TAB_TO_PATH } from '../data/seoRoutes';

interface AboutPageProps {
  language: 'en' | 'sw';
  onNavigate: (tab: string) => void;
  openReportModal: () => void;
}

export const AboutPage: React.FC<AboutPageProps> = ({
  language,
  onNavigate,
  openReportModal
}) => {
  const isSw = language === 'sw';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-14">
      {/* Editorial Header */}
      <header className="space-y-5 border-b border-slate-200 pb-10">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <span>{isSw ? 'Kuhusu FixMyCountry' : 'About FixMyCountry'}</span>
          <span aria-hidden="true">·</span>
          <span>{isSw ? 'Jukwaa la Uwazi wa Kiraia' : 'Public Civic Transparency Registry'}</span>
          <span aria-hidden="true">·</span>
          <span>{isSw ? 'Kaunti 47 za Kenya' : 'All 47 Kenyan Counties'}</span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-bold font-serif text-slate-900 leading-tight max-w-3xl text-balance">
          {isSw
            ? 'Tunawaunganisha wananchi na mamlaka husika ili kujenga miundombinu bora na uwajibikaji.'
            : 'Built for accountable public infrastructure and safer civic reporting across Kenya.'}
        </h1>

        <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
          {isSw
            ? 'FixMyCountry ni jukwaa huru la kiraia linalowezesha wakazi kuripoti matatizo ya barabara, maji, umeme, taka, na huduma za umma kwa ushahidi wa picha, kufuatilia utekelezaji hadharani, na kuripoti visa nyeti kwa usiri kamili.'
            : 'FixMyCountry is a citizen-first civic engagement platform that helps residents document infrastructure failures, route complaints to the responsible county or national authority, and verify repairs openly—while safeguarding reporter privacy and sensitive disclosures.'}
        </p>

        <div className="pt-2 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={openReportModal}
            className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2"
          >
            <span>{isSw ? 'Ripoti Tatizo Sasa' : 'Report an Issue'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <a
            href={TAB_TO_PATH.terms}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                e.preventDefault();
                onNavigate('terms');
              }
            }}
            className="px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2"
          >
            <FileText className="w-4 h-4 text-teal-700" />
            <span>{isSw ? 'Soma Masharti na Vigezo' : 'Read Terms & Conditions'}</span>
          </a>
        </div>
      </header>

      {/* Section 01: How the Platform Works */}
      <section className="space-y-6 border-b border-slate-200 pb-12">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            {isSw ? '01. Jinsi Jukwaa Linavyofanya Kazi' : '01. How the Platform Works'}
          </p>
          <h2 className="text-2xl font-bold font-serif text-slate-900">
            {isSw ? 'Kutoka ripoti ya mwananchi hadi utatuzi uliothibitishwa' : 'From citizen observation to verified repair'}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-2">
          <div className="space-y-2.5">
            <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-teal-700">
              <Camera className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              {isSw ? 'Ushahidi Halisi wa Jamii' : 'Real Evidence, Zero Fabricated Data'}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isSw
                ? 'Kila ripoti kwenye daftari la umma hutokana na mwananchi halisi. Takwimu na ramani zinaonyesha tu ripoti halisi zilizowasilishwa na jamii.'
                : 'Every case in the public registry is submitted directly by real citizens with photo evidence and location context. Public analytics reflect genuine reports without automated filler.'}
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-teal-700">
              <Building2 className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              {isSw ? 'Uelekezaji kwa Mamlaka Husika' : 'Direct Statutory Routing'}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isSw
                ? 'Mfumo unatambua wakala anayehusika (kama KeNHA, KURA, KeRRA, KPLC au kaunti) na kutayarisha barua rasmi ya malalamiko kwa Kiingereza na Kiswahili.'
                : 'Issues are automatically matched to the responsible road, utility, county, or oversight body (such as KeNHA, KURA, KeRRA, KPLC, or County Governments) with bilingual formal complaint drafts.'}
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-teal-700">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              {isSw ? 'Uthibitisho wa Picha Baada ya Matengenezo' : 'Photo-Verified Resolutions'}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isSw
                ? 'Malalamiko hayawezi kuwekwa kama yametatuliwa bila kupakia picha mpya ya eneo lililorekebishwa na kuthibitishwa na AI.'
                : 'Complaints cannot be marked as resolved without uploading a clear resolution photo analyzed by AI to confirm physical repair, remaining archived for 3 days after completion.'}
            </p>
          </div>
        </div>
      </section>

      {/* Section 02: How User Data Is Protected */}
      <section className="space-y-6 border-b border-slate-200 pb-12">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            {isSw ? '02. Ulinzi wa Taarifa za Mtumiaji' : '02. How User Data Is Protected'}
          </p>
          <h2 className="text-2xl font-bold font-serif text-slate-900">
            {isSw ? 'Usalama na faragha katika kila hatua' : 'Privacy-by-design across every report'}
          </h2>
          <p className="text-sm text-slate-600 max-w-2xl leading-relaxed pt-1">
            {isSw
              ? 'Tunakusanya kiwango kidogo tu cha taarifa zinazohitajika kufuatilia tatizo la umma. Hatutoi au kuuza taarifa zako kwa watangazaji.'
              : 'We collect only the minimum information required to document a civic issue and connect it to an authority. Citizen details are never sold or shared with third-party data brokers.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
              <Lock className="w-4 h-4 text-teal-700 shrink-0" />
              <span>{isSw ? 'Hifadhi Salama na Sheria Kali za Ufikiaji' : 'Strict Database Access & Validation Rules'}</span>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isSw
                ? 'Ripoti zote husafirishwa kupitia muunganisho uliosimbwa wa HTTPS/TLS na kukaguliwa na sheria za usalama za Firestore kabla ya kuhifadhiwa. Msimamizi aliyeidhinishwa pekee ndiye anaweza kufuta au kurekebisha rekodi za usimamizi.'
                : 'All submissions travel over encrypted HTTPS/TLS connections and pass strict server-side Firestore schema and validation rules. Public feeds cannot list confidential records, and only verified administrators can remove records.'}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
              <Scale className="w-4 h-4 text-teal-700 shrink-0" />
              <span>{isSw ? 'Uhifadhi wa Picha na Haki ya Kutokujulikana' : 'Evidence Retention & Minimal Personal Footprint'}</span>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isSw
                ? 'Hulazimiki kufungua akaunti ili kuripoti tatizo. Picha za ushahidi hubaki wazi hadi tatizo litatuliwe (au ziondolewe na msimamizi), na ripoti zilizotatuliwa huhifadhiwa kwa siku 3 baada ya uthibitisho.'
                : 'You do not need an account to file a civic report or view public cases. Uploaded photos remain visible until resolved or moderated, and resolved cases stay visible for 3 days for public verification before automatic cleanup.'}
            </p>
          </div>
        </div>
      </section>

      {/* Section 03: Anonymity in Sensitive Cases */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-700">
              <EyeOff className="w-4 h-4" />
              <span>{isSw ? '03. Kutokutambulika kwa Visa Nyeti' : '03. Anonymity in Sensitive Cases'}</span>
            </div>
            <h2 className="text-2xl font-bold font-serif text-slate-900">
              {isSw
                ? 'Chagua kuficha utambulisho wako wakati wa kuripoti visa nyeti'
                : 'Choose full anonymity whenever safety or sensitivity requires it'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isSw
                ? 'Wakati wa kuripoti masuala ya kawaida au visa nyeti kama ukatili wa kijinsia, unyanyasaji wa watoto, ukatili wa polisi, au ufisadi, una udhibiti kamili wa jinsi utambulisho wako unavyoshughulikiwa.'
                : 'Whether reporting everyday infrastructure failures or high-risk abuse and corruption, FixMyCountry provides three distinct protection levels so citizens never have to expose their identity.'}
            </p>
          </div>
          <a
            href={TAB_TO_PATH.anonymous}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                e.preventDefault();
                onNavigate('anonymous');
              }
            }}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 self-start"
          >
            {isSw ? 'Fungua Lango la Siri' : 'Open Confidential Portal'}
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-1.5">
            <h3 className="text-sm font-bold text-slate-900">
              {isSw ? '1. Ripoti ya Umma Bila Jina' : '1. Anonymous Public Reporting'}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isSw
                ? 'Washa chaguo la "Ripoti bila jina" kwenye fomu ya kawaida ili kuondoa jina na wasifu wako kwenye daftari la umma.'
                : 'Toggle "Submit Anonymously" inside the standard report form to strip your account name and username before the report is published publicly.'}
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-sm font-bold text-slate-900">
              {isSw ? '2. Ufichuzi wa Siri (Visa Nyeti)' : '2. Confidential Non-Public Cases'}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isSw
                ? 'Visa vya unyanyasaji wa kijinsia, watoto, usafirishaji haramu au ukatili wa polisi huhifadhiwa nje ya orodha ya umma na hufuatiliwa tu kwa nambari yako ya siri (CONF-XXXXXX).'
                : 'Reports involving GBV, child protection, domestic violence, human trafficking, or police brutality are isolated from the public feed, map, and search—trackable solely via a private CONF-XXXXXX token.'}
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-sm font-bold text-slate-900">
              {isSw ? '3. Wafichua Ufisadi (Whistleblowers)' : '3. Corruption Whistleblowing'}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isSw
                ? 'Ripoti za rushwa na ufisadi hufuta moja kwa moja taarifa zote za mtoa taarifa kabla ya kuchapishwa na kuelekezwa kwa EACC, DCI na Mkaguzi Mkuu.'
                : 'Corruption, bribery, and procurement fraud reports automatically scrub reporter identity to "Anonymous Whistleblower" before storage and route evidence toward oversight bodies like EACC and DCI.'}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
