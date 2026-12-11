import React, { useState, useRef } from 'react';
import { 
  ShieldAlert, 
  Lock, 
  EyeOff, 
  PhoneCall, 
  Send, 
  Search, 
  CheckCircle2, 
  AlertTriangle, 
  Copy, 
  Building2, 
  FileText, 
  Sparkles, 
  UserX, 
  ExternalLink,
  ShieldCheck,
  MessageSquare,
  ChevronRight,
  ArrowRight,
  Info,
  Upload,
  Camera,
  X,
  Loader2
} from 'lucide-react';
import { IssueReport, IssueCategory } from '../types';
import { KENYA_COUNTIES } from '../data/initialData';
import { resolveKenyanCoordinates } from '../data/kenyanLocations';
import { compressImageFile, isShareableMediaUrl } from '../utils/imageUtils';
import { getAuthorityForCategory } from '../utils/authorityMatcher';
import { lookupConfidentialReportInFirestore } from '../utils/firestoreReports';
import { isFirestoreQuotaError } from '../firebase';
import { ReportCard } from './ReportCard';

interface AnonymousPortalProps {
  reports: IssueReport[];
  onSubmitSensitiveReport: (reportData: any) => Promise<any>;
  openReportDetail: (report: IssueReport) => void;
  language: 'en' | 'sw';
}

export const AnonymousPortal: React.FC<AnonymousPortalProps> = ({
  reports,
  onSubmitSensitiveReport,
  openReportDetail,
  language
}) => {
  const isSw = language === 'sw';
  const [activeSubTab, setActiveSubTab] = useState<'submit' | 'lookup' | 'whistleblower_feed' | 'hotlines'>('submit');

  // Form State
  const [reportMode, setReportMode] = useState<'sensitive' | 'corruption'>('sensitive');
  const [category, setCategory] = useState<IssueCategory>('Sexual Assault & GBV');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [county, setCounty] = useState('Nairobi');
  const [town, setTown] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [uploadedMedia, setUploadedMedia] = useState<string[]>([]);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [urgency, setUrgency] = useState<'High' | 'Critical'>('Critical');
  const [generatingDescription, setGeneratingDescription] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [portalError, setPortalError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<any | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDeviceFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remainingSlots = Math.max(0, 4 - uploadedMedia.length);
    if (remainingSlots === 0) {
      setPortalError('Maximum of 4 evidence files allowed per report.');
      if (e.target) e.target.value = '';
      return;
    }

    setPortalError(null);
    setUploadingMedia(true);
    try {
      const selected = (Array.from(files) as File[]).slice(0, remainingSlots);
      const nextItems: string[] = [];
      for (const file of selected) {
        try {
          const compressed = await compressImageFile(file);
          nextItems.push(compressed);
        } catch (err: any) {
          setPortalError(err?.message || 'Unable to process selected image. Please try a JPEG or PNG photo.');
        }
      }
      if (nextItems.length > 0) {
        setUploadedMedia((prev) => [...prev, ...nextItems].slice(0, 4));
      }
    } finally {
      setUploadingMedia(false);
      if (e.target) e.target.value = '';
    }
  };

  // Status Lookup State
  const [lookupCode, setLookupCode] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResult, setLookupResult] = useState<any | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const sensitiveCategoriesList: IssueCategory[] = [
    'Sexual Assault & GBV',
    'Child Abuse & Protection',
    'Domestic Violence',
    'Human Trafficking',
    'Police Brutality & Extortion'
  ];

  const corruptionCategoriesList: IssueCategory[] = [
    'Corruption & Graft',
    'Bribery & Kickbacks',
    'Procurement Fraud',
    'Land Grabbing'
  ];

  // Handle Mode Change
  const handleModeChange = (mode: 'sensitive' | 'corruption') => {
    setReportMode(mode);
    if (mode === 'sensitive') {
      setCategory('Sexual Assault & GBV');
    } else {
      setCategory('Corruption & Graft');
    }
  };

  const canGeneratePortalDescription = Boolean(category && county && title.trim().length >= 3);

  // Generate ONLY detailed statement from entered category, location, and title
  const handleGenerateDescription = async () => {
    if (generatingDescription) return;
    if (!canGeneratePortalDescription) {
      setPortalError(
        isSw
          ? 'Tafadhali chagua aina ya kesi, kaunti/eneo, na uandike kichwa cha kesi kwanza.'
          : 'Please select a category, location, and enter a case title first before generating the description.'
      );
      return;
    }
    setPortalError(null);
    setGeneratingDescription(true);
    try {
      const res = await fetch('/api/ai/generate-description', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          category,
          urgency,
          location: {
            county,
            town: town.trim() || ''
          },
          authorityName: getAuthorityForCategory(category, county, {
            title: title.trim(),
            description: description.trim(),
            town: town.trim()
          }).name,
          language
        })
      });
      const data = await res.json();
      if (!res.ok || !data?.description) {
        throw new Error(data?.error || 'Unable to generate detailed statement.');
      }
      setDescription(data.description);
    } catch (err: any) {
      setPortalError(
        err?.message ||
          (isSw
            ? 'Imeshindwa kutengeneza maelezo. Tafadhali andika maelezo ya kisa.'
            : 'Unable to generate description right now. Please enter the case details manually.')
      );
    } finally {
      setGeneratingDescription(false);
    }
  };

  // Submit Form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim() || submitting || uploadingMedia) return;

    setPortalError(null);
    setSubmitting(true);
    try {
      const urlCandidate = evidenceUrl.trim();
      const photos = [
        ...uploadedMedia,
        ...(urlCandidate && isShareableMediaUrl(urlCandidate) ? [urlCandidate] : [])
      ].slice(0, 4);

      const resolvedCoords = resolveKenyanCoordinates({
        county,
        town: town.trim() || `${county} Region`
      });

      const payload = {
        title: title.trim(),
        description: description.trim(),
        category,
        urgency,
        isAnonymous: true,
        sensitivityLevel: reportMode === 'sensitive' ? 'Confidential_NonPublic' : 'Corruption_PublicWhistleblower',
        photos,
        location: {
          county,
          town: town.trim() || `${county} Region`,
          constituency: 'Confidential Ward',
          ward: 'Protected Area',
          address: 'Location details held in secure confidence',
          latitude: resolvedCoords.latitude,
          longitude: resolvedCoords.longitude
        }
      };

      const result = await onSubmitSensitiveReport(payload);
      if (!result) {
        setPortalError(
          isSw
            ? 'Imeshindwa kuhifadhi ripoti. Tafadhali jaribu tena au punguza ukubwa wa picha.'
            : 'Failed to save report. Please try again or use smaller photos.'
        );
        return;
      }
      setSubmittedResult(result);
      // Reset only after confirmed persistence
      setTitle('');
      setDescription('');
      setTown('');
      setEvidenceUrl('');
      setUploadedMedia([]);
    } catch (err: any) {
      console.error('Error submitting sensitive report:', err);
      if (isFirestoreQuotaError(err)) {
        setPortalError(
          isSw
            ? 'Mfumo una shughuli nyingi kwa sasa. Tafadhali jaribu tena baada ya dakika chache.'
            : 'Service is temporarily busy. Please try again in a few minutes.'
        );
      } else {
        setPortalError(err?.message || 'Failed to save report. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Lookup Code Handler (queries Firestore across all devices, falls back to API)
  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupCode.trim()) return;

    setLookupLoading(true);
    setLookupError(null);
    setLookupResult(null);

    try {
      const firestoreMatch = await lookupConfidentialReportInFirestore(lookupCode.trim());
      if (firestoreMatch) {
        setLookupResult(firestoreMatch);
        return;
      }

      const res = await fetch('/api/reports/confidential-track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackingCode: lookupCode.trim() })
      });
      const data = await res.json();
      if (res.ok) {
        setLookupResult(data);
      } else {
        setLookupError(data.error || 'No case found matching this code.');
      }
    } catch {
      setLookupError('Failed to reach database. Please try again.');
    } finally {
      setLookupLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  // Filter public corruption whistleblower cases for the feed tab
  const publicCorruptionReports = reports.filter(r => 
    r.sensitivityLevel === 'Corruption_PublicWhistleblower' ||
    ['Corruption & Graft', 'Bribery & Kickbacks', 'Procurement Fraud', 'Land Grabbing'].includes(r.category)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white rounded-3xl p-6 sm:p-10 shadow-2xl border border-slate-700/80 relative overflow-hidden">
        <div className="absolute -right-12 -bottom-12 w-64 h-64 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="max-w-3xl space-y-4 relative z-10">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-red-500/20 text-red-300 text-xs font-bold border border-red-500/30">
            <Lock className="w-3.5 h-3.5 text-red-400" />
            <span>{isSw ? 'Jukwaa la Siri la Uraia na Usalama' : 'Secure Civic & Whistleblower Protection Portal'}</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight font-serif text-white">
            {isSw ? 'Kituo cha Kuripoti kwa Siri na Ulinzi wa Raia' : 'Anonymous & Whistleblower Protection Portal'}
          </h1>

          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
            {isSw 
              ? 'Ripoti matukio nyeti ya unyanyasaji wa kijinsia, dhuluma kwa watoto, au ufisadi bila hofu. Maelezo yako yanalindwa kikamilifu.' 
              : 'Safely report sensitive personal safety, gender violence, child abuse, and public corruption cases with guaranteed privacy and direct agency escalation.'}
          </p>

          {/* Direct Rules Badges */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div className="bg-slate-800/90 p-3.5 rounded-2xl border border-slate-700 flex items-start space-x-3">
              <EyeOff className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs">
                <span className="font-bold text-amber-300 block mb-0.5">
                  1. {isSw ? 'Unyanyasaji na Dhuluma (Siri Kabisa)' : 'Sexual Assault & Child Abuse (Confidential)'}
                </span>
                <p className="text-slate-300 text-[11px] leading-normal">
                  {isSw 
                    ? 'HAIWEKWI KWEUKE kwenye jukwaa la umma. Inatumwa moja kwa moja kwa Dawati la Jinsia (DCI), Childline 116 na FIDA.' 
                    : 'Will NOT be published to live public feed. Routed directly to Gender Desks, Childline 116 & protection officers.'}
                </p>
              </div>
            </div>

            <div className="bg-slate-800/90 p-3.5 rounded-2xl border border-slate-700 flex items-start space-x-3">
              <UserX className="w-5 h-5 text-teal-400 shrink-0 mt-0.5" />
              <div className="text-xs">
                <span className="font-bold text-teal-300 block mb-0.5">
                  2. {isSw ? 'Ufisadi na Mfichua Siri (Ua Umma, Mtumaji Ficho)' : 'Corruption Whistleblower (Public Case, Reporter Hidden)'}
                </span>
                <p className="text-slate-300 text-[11px] leading-normal">
                  {isSw 
                    ? 'Maelezo ya mtumaji YANAFICHWA kabisa, lakini KERO ITAWEKWA KWEUKE ili umma na EACC wafuatilie.' 
                    : 'Your identity is strictly REDACTED. The corruption case is published publicly to mobilize civic pressure.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Portal Sub-Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveSubTab('submit')}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all ${
            activeSubTab === 'submit'
              ? 'bg-teal-700 text-white shadow-md'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <Send className="w-4 h-4" />
          <span>{isSw ? 'Tuma Ripoti ya Siri' : 'Submit Anonymous Report'}</span>
        </button>

        <button
          onClick={() => setActiveSubTab('lookup')}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all ${
            activeSubTab === 'lookup'
              ? 'bg-teal-700 text-white shadow-md'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <Search className="w-4 h-4" />
          <span>{isSw ? 'Fuatilia Maendeleo (Token)' : 'Track Private Case Status'}</span>
        </button>

        <button
          onClick={() => setActiveSubTab('whistleblower_feed')}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all ${
            activeSubTab === 'whistleblower_feed'
              ? 'bg-teal-700 text-white shadow-md'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <ShieldAlert className="w-4 h-4 text-amber-500" />
          <span>{isSw ? 'Ripoti za Ufisadi za Umma' : 'Public Corruption Cases'} ({publicCorruptionReports.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('hotlines')}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all ${
            activeSubTab === 'hotlines'
              ? 'bg-teal-700 text-white shadow-md'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <PhoneCall className="w-4 h-4 text-red-500" />
          <span>{isSw ? 'Nambari za Dharura (Kenya)' : 'Emergency Hotlines'}</span>
        </button>
      </div>

      {/* TAB 1: SUBMIT SENSITIVE REPORT */}
      {activeSubTab === 'submit' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
          
          {submittedResult ? (
            <div className="bg-teal-50 border border-teal-200 rounded-2xl p-6 sm:p-8 space-y-5 text-center">
              <div className="w-16 h-16 bg-teal-600 text-white rounded-full flex items-center justify-center mx-auto shadow-lg">
                <CheckCircle2 className="w-10 h-10" />
              </div>

              <div className="space-y-2">
                <h3 className="text-2xl font-bold text-slate-900 font-serif">
                  {isSw ? 'Ripoti Yako imewasilishwa kwa Usalama' : 'Confidential Report Received Securely'}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto">
                  {submittedResult.isConfidential 
                    ? (isSw ? 'Ripoti hii HAIWEKWI kweuke kwenye jukwaa la umma. Imetumwa moja kwa moja kwa idara za usalama na haki za binadamu.' : 'This report is strictly confidential and has NOT been published to the live public board. Dispatched to special protection units.')
                    : (isSw ? 'Kesi ya ufisadi imewekwa kweuke lakini maelezo yako ya kibinafsi YANAFICHWA kabisa.' : 'The corruption case has been added to the public tracking feed with your reporter identity 100% redacted.')
                  }
                </p>
              </div>

              {/* Tracking Token Box */}
              <div className="bg-white border border-teal-300 rounded-2xl p-5 max-w-md mx-auto space-y-2 shadow-inner">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                  {isSw ? 'Token Yako ya Siri ya Kufuatilia' : 'Your Secret Case Tracking Code'}
                </span>
                <div className="flex items-center justify-center space-x-3">
                  <span className="text-2xl font-extrabold tracking-widest text-teal-700 font-mono">
                    {submittedResult.confidentialTrackingCode || submittedResult.referenceNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(submittedResult.confidentialTrackingCode || submittedResult.referenceNumber)}
                    className="p-2 rounded-lg bg-teal-100 text-teal-800 hover:bg-teal-200 text-xs font-bold flex items-center space-x-1"
                  >
                    <Copy className="w-4 h-4" />
                    <span>{copiedCode ? 'Copied!' : 'Copy'}</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 italic">
                  {isSw ? 'Hifadhi kodi hii ili kuangalia maendeleo ya kesi yako bila kutumia akaunti.' : 'Save this code to track response updates from assigned agencies without logging in.'}
                </p>
              </div>

              <div className="pt-2">
                <button
                  onClick={() => setSubmittedResult(null)}
                  className="px-6 py-2.5 rounded-xl bg-teal-700 text-white font-bold text-sm hover:bg-teal-800"
                >
                  {isSw ? 'Tuma Ripoti Nyingine' : 'File Another Confidential Report'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              
              {/* Step 1: Select Type */}
              <div className="space-y-3">
                <label className="block text-sm font-bold text-slate-900">
                  1. {isSw ? 'Chagua Aina ya Ripoti ya Siri' : 'Select Confidential Report Type'}
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  
                  {/* Mode A: Sensitive Non-Public */}
                  <div 
                    onClick={() => handleModeChange('sensitive')}
                    className={`p-4 rounded-2xl border-2 cursor-pointer transition-all space-y-2 ${
                      reportMode === 'sensitive'
                        ? 'border-red-500 bg-red-50/50'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <Lock className="w-5 h-5 text-red-600" />
                        <span className="font-bold text-sm text-slate-900">
                          {isSw ? '1. Dhuluma na Usalama wa Mtu' : 'Personal Safety & Abuse'}
                        </span>
                      </div>
                      <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-red-100 text-red-700">
                        {isSw ? 'Siri (Binafsi)' : '100% Non-Public'}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600">
                      {isSw 
                        ? 'Unyanyasaji wa kijinsia, watoto, au ukatili wa polisi. HAIWEKWI KWENYE LUGHA YA UMMA.' 
                        : 'Sexual assault, child abuse, GBV, or extortion. NOT published on public live feed.'}
                    </p>
                  </div>

                  {/* Mode B: Public Corruption Whistleblower */}
                  <div 
                    onClick={() => handleModeChange('corruption')}
                    className={`p-4 rounded-2xl border-2 cursor-pointer transition-all space-y-2 ${
                      reportMode === 'corruption'
                        ? 'border-teal-600 bg-teal-50/50'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <ShieldAlert className="w-5 h-5 text-teal-600" />
                        <span className="font-bold text-sm text-slate-900">
                          {isSw ? '2. Ufisadi na Mfichua Siri' : 'Corruption & Graft Whistleblower'}
                        </span>
                      </div>
                      <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-teal-100 text-teal-700">
                        {isSw ? 'Kesi Kweuke, Jina Ficho' : 'Public Case, Anon User'}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600">
                      {isSw 
                        ? 'Kutoa au kupokea rushwa, kandarasi za wizi, au CDF. Jina lako FICHWA kabisa, kesi iwe wazi.' 
                        : 'Bribery, procurement fraud, land grabbing. Identity HIDDEN, case published for civic pressure.'}
                    </p>
                  </div>

                </div>
              </div>

              {/* Category Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {isSw ? 'Aina ya Kero' : 'Specific Category'}
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as IssueCategory)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-semibold"
                  >
                    {reportMode === 'sensitive' ? (
                      sensitiveCategoriesList.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))
                    ) : (
                      corruptionCategoriesList.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {isSw ? 'Kaunti' : 'County'}
                  </label>
                  <select
                    value={county}
                    onChange={(e) => setCounty(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-semibold"
                  >
                    {KENYA_COUNTIES.map((c) => (
                      <option key={c} value={c}>{c} County</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Title & Town */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {isSw ? 'Anwani ya Kesi / Kichwa cha Habari' : 'Case Title / Brief Summary'}
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={reportMode === 'sensitive' ? 'e.g., Incident near market square...' : 'e.g., Misappropriation of CDF road funds in constituency...'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {isSw ? 'Mji / Eneo (Hiari)' : 'Town / Landmark (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={town}
                    onChange={(e) => setTown(e.target.value)}
                    placeholder="e.g. Westlands / Kilifi Town"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
                  />
                </div>
              </div>

              {/* Full Statement Description */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="block text-xs font-bold text-slate-700">
                    {isSw ? 'Maelezo Kamili ya Kisa' : 'Detailed Confidential Statement'}
                  </label>
                  <button
                    type="button"
                    onClick={handleGenerateDescription}
                    disabled={generatingDescription || !canGeneratePortalDescription}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-teal-200 bg-teal-50/70 hover:bg-teal-100/80 text-teal-800 text-[11px] font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {generatingDescription ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Sparkles className="w-3 h-3 text-teal-600" />
                    )}
                    <span>
                      {generatingDescription
                        ? (isSw ? 'Inaandika...' : 'Generating...')
                        : (isSw ? 'Tengeneza maelezo kwa AI' : 'Generate detailed description')}
                    </span>
                  </button>
                </div>
                {!canGeneratePortalDescription && (
                  <p className="text-[11px] text-slate-500 mb-1.5">
                    {isSw
                      ? 'Chagua aina, kaunti/eneo, na uandike kichwa cha kesi kwanza ili kutengeneza maelezo.'
                      : 'Enter category, location, and case title above first to generate a tailored description.'}
                  </p>
                )}
                <textarea
                  required
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    reportMode === 'sensitive'
                      ? 'Provide facts, date, time, and relevant details — or click Generate detailed description above.'
                      : 'Provide evidence, involved officials/offices, dates, and amounts if known — or click Generate detailed description above.'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
                />
              </div>

              {/* Device Media & Evidence Upload */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-700">
                    {isSw ? 'Uthibitisho wa Picha / Video / Hati kutoka Kifaa' : 'Evidence Photos / Videos / Documents from Device'}
                  </label>
                  <button
                    type="button"
                    disabled={uploadingMedia || uploadedMedia.length >= 4}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-bold shadow-xs transition-all"
                  >
                    {uploadingMedia ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                    <span>
                      {uploadingMedia
                        ? (isSw ? 'Inapakia...' : 'Processing...')
                        : (isSw ? 'Chagua Faili kutoka Kifaa' : 'Upload Media from Device')}
                    </span>
                  </button>
                </div>

                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*,video/*,application/pdf"
                  multiple
                  onChange={handleDeviceFileUpload}
                  className="hidden"
                />

                {/* Grid Previews */}
                {uploadedMedia.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {uploadedMedia.map((url, idx) => (
                      <div key={idx} className="relative rounded-xl overflow-hidden h-24 border border-slate-200 bg-slate-100">
                        {url.startsWith('data:video') ? (
                          <video src={url} className="w-full h-full object-cover" />
                        ) : (
                          <img src={url} alt={`Evidence ${idx + 1}`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        )}
                        <button
                          type="button"
                          onClick={() => setUploadedMedia(uploadedMedia.filter((_, i) => i !== idx))}
                          className="absolute top-1 right-1 bg-red-600 text-white p-1 rounded-full text-xs hover:bg-red-700 shadow-xs"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <input
                    type="url"
                    value={evidenceUrl}
                    onChange={(e) => setEvidenceUrl(e.target.value)}
                    placeholder={isSw ? 'Au weka kiungo cha mtandao (URL)...' : 'Or paste direct evidence document/photo URL...'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
                  />
                </div>
              </div>

              {portalError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 font-medium">
                  {portalError}
                </div>
              )}

              {/* Submit CTA */}
              <div className="pt-2 flex items-center justify-between border-t border-slate-200">
                <div className="flex items-center space-x-2 text-[11px] text-slate-500">
                  <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0" />
                  <span>{isSw ? 'Usimbaji fiche wa TLS / HTTPS umewezeshwa' : 'TLS Encrypted & Zero Identity Logging'}</span>
                </div>

                <button
                  type="submit"
                  disabled={submitting || uploadingMedia}
                  className="px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-md flex items-center space-x-2 disabled:opacity-50"
                >
                  <Lock className="w-4 h-4" />
                  <span>
                    {uploadingMedia
                      ? (isSw ? 'Inaandaa picha...' : 'Processing media...')
                      : submitting 
                        ? (isSw ? 'Inawasilishwa kwa Siri...' : 'Encrypting & Submitting...') 
                        : (isSw ? 'Wasilisha kwa Siri' : 'Submit Privately')}
                  </span>
                </button>
              </div>

            </form>
          )}

        </div>
      )}

      {/* TAB 2: TRACK PRIVATE CASE STATUS */}
      {activeSubTab === 'lookup' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
          <div className="max-w-xl mx-auto space-y-4">
            <div className="text-center space-y-1">
              <h3 className="text-xl font-bold font-serif text-slate-900">
                {isSw ? 'Fuatilia Maendeleo ya Kesi ya Siri' : 'Private Confidential Case Status Tracker'}
              </h3>
              <p className="text-xs text-slate-500">
                {isSw ? 'Weka kodi yako ya siri kuona hatua zilizochukuliwa na idara ya ulinzi.' : 'Enter your secret tracking token (e.g. CONF-849201) to check direct agency progress.'}
              </p>
            </div>

            <form onSubmit={handleLookup} className="flex gap-2">
              <input
                type="text"
                required
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value)}
                placeholder="e.g. CONF-849201 or FMC-2026-NBI-0012"
                className="flex-1 px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-mono font-bold"
              />
              <button
                type="submit"
                disabled={lookupLoading}
                className="px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold flex items-center space-x-1"
              >
                <Search className="w-4 h-4" />
                <span>{lookupLoading ? 'Searching...' : 'Search'}</span>
              </button>
            </form>

            {lookupError && (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center space-x-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{lookupError}</span>
              </div>
            )}

            {lookupResult && (
              <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200 space-y-4 text-xs">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Ref Token</span>
                    <span className="font-mono font-extrabold text-teal-700 text-base">
                      {lookupResult.confidentialTrackingCode || lookupResult.referenceNumber}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Status</span>
                    <span className="inline-block px-2.5 py-1 rounded-full bg-teal-100 text-teal-800 font-bold">
                      {lookupResult.status}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="font-bold text-slate-700 block mb-1">
                    {isSw ? 'Idara Zilizotumwa Kesi' : 'Assigned Protection Agencies'}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {lookupResult.targetProtectionAgencies?.map((agency: string) => (
                      <span key={agency} className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold">
                        {agency}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <span className="font-bold text-slate-800 block">
                    {isSw ? 'Kumbukumbu ya Hatua' : 'Timeline Audit Trail'}
                  </span>
                  <div className="space-y-2">
                    {lookupResult.timeline?.map((item: any) => (
                      <div key={item.id} className="bg-white p-3 rounded-xl border border-slate-200 space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-slate-500 font-bold">
                          <span>{item.actor}</span>
                          <span>{new Date(item.timestamp).toLocaleDateString()}</span>
                        </div>
                        <p className="text-slate-700 font-medium">{item.note}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: PUBLIC WHISTLEBLOWER FEED */}
      {activeSubTab === 'whistleblower_feed' && (
        <div className="space-y-4">
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-800 flex items-center space-x-3">
            <Info className="w-5 h-5 shrink-0 text-amber-600" />
            <p>
              {isSw 
                ? 'Kesi hizi za ufisadi ziko kweuke kwa ajili ya kufuatilia uwajibikaji, lakini maelezo ya walioripoti YANAFICHWA 100% kwa ulinzi wao.' 
                : 'These public corruption & graft reports mobilize civic oversight. Reporter identities are strictly redacted for complete whistleblower safety.'}
            </p>
          </div>

          {publicCorruptionReports.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 shadow-xs">
              <ShieldAlert className="w-12 h-12 text-slate-400 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-800">
                {isSw ? 'Hakuna Kesi za Ufisadi Bado' : 'No Corruption Whistleblower Cases Filed Yet'}
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                {isSw ? 'Kuwa wa kwanza kuripoti matumizi mbaya ya fedha au rushwa kwa siri.' : 'Be the first to file a whistleblower report on graft or procurement fraud.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {publicCorruptionReports.map((report) => (
                <ReportCard
                  key={report.id}
                  report={report}
                  onOpenDetail={openReportDetail}
                  language={language}
                  showViews={false}
                  variant="whistleblower"
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: EMERGENCY HOTLINES */}
      {activeSubTab === 'hotlines' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
          <div>
            <h3 className="text-xl font-bold font-serif text-slate-900">
              {isSw ? 'Nambari za Dharura na Msaada wa Haraka Kenya' : 'Emergency Protection & Toll-Free Hotlines (Kenya)'}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {isSw ? 'Nambari za bure na mashirika ya msaada yanayoweza kukusaidia mara moja.' : 'Free 24/7 toll-free hotlines for direct emergency response and human rights assistance.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            
            <div className="bg-red-50 p-5 rounded-2xl border border-red-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-red-700 text-sm">Police & Rescue</span>
                <span className="px-2 py-0.5 rounded bg-red-600 text-white font-mono font-bold text-xs">999 / 112</span>
              </div>
              <p className="text-xs text-slate-600">National Police Service Emergency Command Center.</p>
            </div>

            <div className="bg-purple-50 p-5 rounded-2xl border border-purple-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-purple-700 text-sm">Gender Based Violence</span>
                <span className="px-2 py-0.5 rounded bg-purple-600 text-white font-mono font-bold text-xs">1195</span>
              </div>
              <p className="text-xs text-slate-600">National Gender Based Violence Toll-Free Helpline (Healthcare & Safe Houses).</p>
            </div>

            <div className="bg-blue-50 p-5 rounded-2xl border border-blue-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-blue-700 text-sm">Child Protection</span>
                <span className="px-2 py-0.5 rounded bg-blue-600 text-white font-mono font-bold text-xs">116</span>
              </div>
              <p className="text-xs text-slate-600">Childline Kenya - Toll free child protection and rescue helpline.</p>
            </div>

            <div className="bg-amber-50 p-5 rounded-2xl border border-amber-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-amber-700 text-sm">EACC (Anti-Corruption)</span>
                <span className="px-2 py-0.5 rounded bg-amber-600 text-white font-mono font-bold text-xs">0800 720 721</span>
              </div>
              <p className="text-xs text-slate-600">Ethics and Anti-Corruption Commission Whistleblower Line.</p>
            </div>

            <div className="bg-teal-50 p-5 rounded-2xl border border-teal-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-teal-700 text-sm">IPOA (Police Oversight)</span>
                <span className="px-2 py-0.5 rounded bg-teal-600 text-white font-mono font-bold text-xs">1547</span>
              </div>
              <p className="text-xs text-slate-600">Independent Policing Oversight Authority (Police Misconduct).</p>
            </div>

            <div className="bg-rose-50 p-5 rounded-2xl border border-rose-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-rose-700 text-sm">FIDA Kenya</span>
                <span className="px-2 py-0.5 rounded bg-rose-600 text-white font-mono font-bold text-xs">0800 720 501</span>
              </div>
              <p className="text-xs text-slate-600">Federation of Women Lawyers - Free legal aid & representation.</p>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
