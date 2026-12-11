import React, { useEffect, useState } from 'react';
import { 
  X, 
  MapPin, 
  ThumbsUp, 
  Download, 
  Share2, 
  Copy, 
  Mail, 
  Phone, 
  Building2, 
  CheckCircle2, 
  Clock, 
  MessageSquare, 
  Sparkles, 
  FileText, 
  CheckCircle, 
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
  AlertCircle,
  Send,
  Camera,
  Check,
  Upload,
  Image as ImageIcon,
  Trash2,
  Loader2
} from 'lucide-react';
import { IssueReport } from '../types';
import { downloadComplaintPdf } from '../lib/pdfGenerator';
import { compressImageFile, DEFAULT_REPORT_PHOTO_FALLBACK } from '../utils/imageUtils';
import { ResolutionAiVerificationInput } from '../utils/firestoreReports';
import { resolveKenyanCoordinates } from '../data/kenyanLocations';
import {
  isUploadedRasterImage,
  ResolutionAiVerificationResult,
  verifyResolutionImageWithAi
} from '../utils/resolutionVerification';

interface ReportDetailModalProps {
  report: IssueReport | null;
  onClose: () => void;
  toggleAffected: (reportId: string, e: React.MouseEvent) => void;
  onAddComment: (reportId: string, content: string) => void;
  onResolveReport: (
    reportId: string,
    note: string,
    photoUrl: string,
    aiVerification: ResolutionAiVerificationInput
  ) => Promise<void> | void;
  language: 'en' | 'sw';
}

export const ReportDetailModal: React.FC<ReportDetailModalProps> = ({
  report,
  onClose,
  toggleAffected,
  onAddComment,
  onResolveReport,
  language
}) => {
  const [activeLangTab, setActiveLangTab] = useState<'en' | 'sw'>('en');
  const [commentInput, setCommentInput] = useState('');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Resolution Workflow Modal State
  const [showResolveForm, setShowResolveForm] = useState(false);
  const [resolverNote, setResolverNote] = useState('');
  const [resolutionPhotoUrl, setResolutionPhotoUrl] = useState('');
  const [uploadingResolutionPhoto, setUploadingResolutionPhoto] = useState(false);
  const [verifyingResolution, setVerifyingResolution] = useState(false);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [aiVerificationResult, setAiVerificationResult] =
    useState<ResolutionAiVerificationResult | null>(null);

  useEffect(() => {
    setShowResolveForm(false);
    setResolverNote('');
    setResolutionPhotoUrl('');
    setUploadingResolutionPhoto(false);
    setVerifyingResolution(false);
    setResolveError(null);
    setAiVerificationResult(null);
  }, [report?.id]);

  const handleDeviceImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setResolveError(null);
    setAiVerificationResult(null);

    if (file.type && !file.type.startsWith('image/')) {
      setResolveError('Please select a photo file (JPEG, PNG, or WebP) showing the resolved case.');
      return;
    }

    setUploadingResolutionPhoto(true);
    try {
      const compressed = await compressImageFile(file);
      if (!isUploadedRasterImage(compressed)) {
        setResolveError('Please choose a valid JPEG, PNG, or WebP photo from your device.');
        return;
      }
      setResolutionPhotoUrl(compressed);
    } catch (err: any) {
      setResolveError(err?.message || 'Unable to process the selected image. Please try another photo.');
    } finally {
      setUploadingResolutionPhoto(false);
    }
  };

  if (!report) return null;

  const handleCopyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (commentInput.trim()) {
      onAddComment(report.id, commentInput.trim());
      setCommentInput('');
    }
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadingResolutionPhoto || verifyingResolution) return;

    setResolveError(null);

    if (!isUploadedRasterImage(resolutionPhotoUrl)) {
      setResolveError(
        'Please upload a photo showing the resolved complaint before marking this case as resolved.'
      );
      return;
    }

    setVerifyingResolution(true);
    setAiVerificationResult(null);
    try {
      const result = await verifyResolutionImageWithAi(
        report,
        resolutionPhotoUrl,
        resolverNote
      );
      setAiVerificationResult(result);

      if (!result.verified) {
        setResolveError(result.reason);
        return;
      }

      await onResolveReport(report.id, resolverNote, resolutionPhotoUrl, {
        verified: true,
        confidence: result.confidence,
        note: result.reason
      });
      setShowResolveForm(false);
    } catch (err: any) {
      setResolveError(
        err?.message || 'Unable to verify resolution image right now. Please try again.'
      );
    } finally {
      setVerifyingResolution(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-4xl overflow-hidden max-h-[92vh] flex flex-col">
        
        {/* Modal Top Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <span className="text-xs font-mono bg-slate-800 px-2.5 py-1 rounded-md text-teal-300 font-bold">
              {report.referenceNumber}
            </span>
            <span className={`px-2.5 py-0.5 rounded text-xs font-bold ${
              report.urgency === 'Critical' ? 'bg-red-600 text-white' :
              report.urgency === 'High' ? 'bg-amber-600 text-white' : 'bg-blue-600 text-white'
            }`}>
              {report.urgency} Urgency
            </span>
            <span className="text-xs text-slate-400 font-medium hidden sm:inline">
              Category: {report.category}
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => downloadComplaintPdf(report, activeLangTab)}
              className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow"
              title="Download Official Complaint PDF"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download PDF</span>
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Modal Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          
          {/* Title & Metadata */}
          <div className="space-y-2">
            {(() => {
              const resolvedCoords = resolveKenyanCoordinates(report.location, report.id);
              return (
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-teal-700 dark:text-teal-400">
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span>{report.location.address || `${report.location.town}, ${report.location.ward} Ward, ${report.location.county} County`}</span>
                  <span className="text-slate-400 font-mono">
                    ({resolvedCoords.isApproximate ? 'Area' : 'GPS'}: {resolvedCoords.latitude}, {resolvedCoords.longitude})
                  </span>
                </div>
              );
            })()}

            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white font-serif leading-snug">
              {report.title}
            </h1>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {report.description}
            </p>
          </div>

          {/* Status Timeline */}
          <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Complaint Status &amp; Timeline
              </span>
              <span className="text-xs font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 px-2.5 py-0.5 rounded border border-teal-200 dark:border-teal-800">
                Current Status: {report.status}
              </span>
            </div>

            <div className="flex items-center overflow-x-auto py-2 space-x-4">
              {report.timeline.map((entry, index) => (
                <div key={entry.id} className="flex-none flex items-center space-x-2 min-w-[160px]">
                  <div className="w-6 h-6 rounded-full bg-teal-600 text-white flex items-center justify-center text-xs font-bold">
                    {index + 1}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{entry.status}</div>
                    <div className="text-[10px] text-slate-400">{new Date(entry.timestamp).toLocaleDateString()}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Photos & Before/After Comparison */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Photo Evidence &amp; Visual Progress
            </h3>

            {report.resolutionDetails ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="relative rounded-2xl overflow-hidden h-52 border border-slate-200 dark:border-slate-700 bg-slate-100">
                    {report.photos[0]?.startsWith('data:video') ? (
                      <video src={report.photos[0]} controls className="w-full h-full object-cover" />
                    ) : (
                      <img
                        src={report.photos[0] || DEFAULT_REPORT_PHOTO_FALLBACK}
                        alt="Before"
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (img.src !== DEFAULT_REPORT_PHOTO_FALLBACK) {
                            img.src = DEFAULT_REPORT_PHOTO_FALLBACK;
                          }
                        }}
                      />
                    )}
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md text-xs font-extrabold bg-red-600 text-white shadow">
                      BEFORE REPORT
                    </span>
                  </div>
                  <div className="relative rounded-2xl overflow-hidden h-52 border border-slate-200 dark:border-slate-700 bg-slate-100">
                    <img
                      src={report.resolutionDetails.resolutionPhotoUrl || DEFAULT_REPORT_PHOTO_FALLBACK}
                      alt="After"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.src !== DEFAULT_REPORT_PHOTO_FALLBACK) {
                          img.src = DEFAULT_REPORT_PHOTO_FALLBACK;
                        }
                      }}
                    />
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md text-xs font-extrabold bg-green-600 text-white shadow">
                      RESOLVED PROOF PHOTO
                    </span>
                  </div>
                </div>

                {report.resolutionDetails.aiVerified && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900 flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold">AI-verified resolution photo</span>
                      {typeof report.resolutionDetails.aiConfidence === 'number' && (
                        <span className="text-emerald-700">
                          {' '}
                          ({Math.round(report.resolutionDetails.aiConfidence * 100)}% confidence)
                        </span>
                      )}
                      {report.resolutionDetails.aiVerificationNote && (
                        <p className="text-emerald-800 mt-0.5 leading-relaxed">
                          {report.resolutionDetails.aiVerificationNote}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-slate-500">
                  Resolved case photos remain visible for 3 days after resolution unless removed earlier by an administrator.
                </p>

                {report.photos.length > 1 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {report.photos.slice(1).map((p, idx) => (
                      <div key={idx} className="rounded-2xl overflow-hidden h-40 border border-slate-200 dark:border-slate-700 bg-slate-100">
                        {p.startsWith('data:video') ? (
                          <video src={p} controls className="w-full h-full object-cover" />
                        ) : (
                          <img
                            src={p}
                            alt={`Evidence ${idx + 2}`}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              const img = e.currentTarget;
                              if (img.src !== DEFAULT_REPORT_PHOTO_FALLBACK) {
                                img.src = DEFAULT_REPORT_PHOTO_FALLBACK;
                              }
                            }}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {report.photos.map((p, idx) => (
                  <div key={idx} className="rounded-2xl overflow-hidden h-52 border border-slate-200 dark:border-slate-700 bg-slate-100">
                    {p.startsWith('data:video') ? (
                      <video src={p} controls className="w-full h-full object-cover" />
                    ) : (
                      <img
                        src={p}
                        alt={`Evidence ${idx + 1}`}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (img.src !== DEFAULT_REPORT_PHOTO_FALLBACK) {
                            img.src = DEFAULT_REPORT_PHOTO_FALLBACK;
                          }
                        }}
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Authority Directory Details Box & 1-Click Action Channels */}
          <div className="bg-teal-900 text-white p-5 rounded-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-teal-800 pb-2">
              <span className="flex items-center space-x-2 text-xs font-bold text-teal-300">
                <Building2 className="w-4 h-4" />
                <span>Responsible Government Authority</span>
              </span>
              <div className="flex items-center space-x-1.5">
                {report.authority?.id === 'auth-nat-01' ? (
                  <span className="text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded">
                    🛣️ KeNHA Highway
                  </span>
                ) : report.authority?.id === 'auth-nat-02' ? (
                  <span className="text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30 px-2 py-0.5 rounded">
                    🏙️ KURA Urban
                  </span>
                ) : report.authority?.id === 'auth-nat-03' ? (
                  <span className="text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded">
                    🌾 KeRRA Rural
                  </span>
                ) : null}
                <span className="text-[10px] font-bold bg-teal-800 text-teal-200 px-2 py-0.5 rounded">
                  {report.authority?.level || 'Local'} Level
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="text-sm font-bold text-white flex items-center space-x-1.5">
                  <span>{report.authority?.name || 'Assigned Authority'}</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                </div>
                <div className="text-xs text-teal-200 mt-0.5">{report.authority?.department || ''}</div>
                <div className="text-[11px] text-teal-300/80 mt-1">{report.authority?.address || ''}</div>
                {report.authority?.id === 'auth-nat-01' && (
                  <div className="text-[10px] text-amber-200/90 mt-1.5 bg-teal-950/70 p-1.5 rounded-lg border border-teal-800">
                    ⚖️ Statutory Mandate: KeNHA manages all National Trunk Highways, Superhighways, Bypasses &amp; Class S/A/B/C corridors.
                  </div>
                )}
                {report.authority?.id === 'auth-nat-02' && (
                  <div className="text-[10px] text-blue-200/90 mt-1.5 bg-teal-950/70 p-1.5 rounded-lg border border-teal-800">
                    ⚖️ Statutory Mandate: KURA manages all city streets, municipal avenues, estate ring roads &amp; urban traffic signals.
                  </div>
                )}
                {report.authority?.id === 'auth-nat-03' && (
                  <div className="text-[10px] text-emerald-200/90 mt-1.5 bg-teal-950/70 p-1.5 rounded-lg border border-teal-800">
                    ⚖️ Statutory Mandate: KeRRA manages all rural feeder roads and constituency connectivity networks.
                  </div>
                )}
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between bg-teal-950/60 p-2 rounded-xl border border-teal-800/60">
                  <span className="flex items-center space-x-1.5 text-teal-200 truncate max-w-[180px]">
                    <Mail className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                    <span className="truncate">{report.authority?.email || 'N/A'}</span>
                  </span>
                  {report.authority?.email && (
                    <button
                      onClick={() => handleCopyText(report.authority.email, 'email')}
                      className="text-[10px] font-bold text-teal-300 hover:underline flex items-center space-x-1 shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedField === 'email' ? 'Copied!' : 'Copy'}</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between bg-teal-950/60 p-2 rounded-xl border border-teal-800/60">
                  <span className="flex items-center space-x-1.5 text-teal-200">
                    <Phone className="w-3.5 h-3.5 text-teal-400" />
                    <span>{report.authority?.phone || 'N/A'}</span>
                  </span>
                  <button
                    onClick={() => handleCopyText(report.authority?.phone || '', 'phone')}
                    className="text-[10px] font-bold text-teal-300 hover:underline flex items-center space-x-1"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copiedField === 'phone' ? 'Copied!' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Direct 1-Click Action Channels */}
            <div className="pt-2 border-t border-teal-800/80">
              <span className="block text-[11px] font-bold text-teal-300 uppercase tracking-wider mb-2">
                1-Click Direct Reporting Channels to Authority:
              </span>
              <div className="grid grid-cols-3 gap-2">
                <a
                  href={`tel:${report.authority?.phone?.split('/')[0].trim() || ''}`}
                  className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs flex items-center justify-center space-x-1.5 shadow transition-all hover:scale-[1.02]"
                  title="Call Hotline Immediately"
                >
                  <Phone className="w-3.5 h-3.5 fill-current" />
                  <span>Call Hotline</span>
                </a>

                <a
                  href={`sms:${report.authority?.phone?.split('/')[0].trim() || ''}?body=${encodeURIComponent(
                    `FIXMYCOUNTRY COMPLAINT ${report.referenceNumber}: ${report.title}. Location: ${report.location.town}, ${report.location.county}. Please resolve.`
                  )}`}
                  className="py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs flex items-center justify-center space-x-1.5 shadow transition-all hover:scale-[1.02]"
                  title="Send Direct SMS"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Send SMS</span>
                </a>

                <a
                  href={`mailto:${report.authority?.email || ''}?subject=${encodeURIComponent(
                    `[FixMyCountry Official Complaint] Ref: ${report.referenceNumber} - ${report.category}`
                  )}&body=${encodeURIComponent(
                    activeLangTab === 'en' ? report.complaintTextEn : report.complaintTextSw
                  )}`}
                  className="py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs flex items-center justify-center space-x-1.5 shadow transition-all hover:scale-[1.02]"
                  title="Send Official Email via Email Client"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Send Email</span>
                </a>
              </div>
            </div>
          </div>

          {/* AI Complaint Letter Viewer */}
          <div className="bg-slate-900 text-slate-100 p-5 rounded-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="flex items-center space-x-2 text-xs font-bold text-teal-400">
                <FileText className="w-4 h-4" />
                <span>Generated Official Complaint Letter</span>
              </span>

              <div className="flex items-center space-x-2">
                <div className="flex bg-slate-800 rounded-lg p-0.5">
                  <button
                    onClick={() => setActiveLangTab('en')}
                    className={`px-2.5 py-1 rounded text-xs font-bold ${activeLangTab === 'en' ? 'bg-teal-600 text-white' : 'text-slate-400'}`}
                  >
                    English
                  </button>
                  <button
                    onClick={() => setActiveLangTab('sw')}
                    className={`px-2.5 py-1 rounded text-xs font-bold ${activeLangTab === 'sw' ? 'bg-teal-600 text-white' : 'text-slate-400'}`}
                  >
                    Kiswahili
                  </button>
                </div>

                <button
                  onClick={() => downloadComplaintPdf(report, activeLangTab)}
                  className="px-3 py-1 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center space-x-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>
              </div>
            </div>

            <pre className="text-xs font-mono whitespace-pre-wrap leading-relaxed text-slate-300 max-h-56 overflow-y-auto p-3 bg-slate-950 rounded-xl border border-slate-800">
              {activeLangTab === 'en' ? report.complaintTextEn : report.complaintTextSw}
            </pre>
          </div>

          {/* Affected Voting & Resolution Button */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
            <button
              onClick={(e) => toggleAffected(report.id, e)}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 font-bold text-xs flex items-center justify-center space-x-2 hover:bg-teal-100"
            >
              <ThumbsUp className="w-4 h-4" />
              <span>I'm Affected Too ({report.affectedCount} Citizens)</span>
            </button>

            {report.status !== 'Resolved' && (
              <button
                onClick={() => setShowResolveForm(!showResolveForm)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-green-700 hover:bg-green-600 text-white font-bold text-xs flex items-center justify-center space-x-2 shadow"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Mark Issue as Resolved (Reporter Workflow)</span>
              </button>
            )}
          </div>

          {/* Resolution Input Drawer Form */}
          {showResolveForm && (
            <form onSubmit={handleResolveSubmit} className="bg-emerald-50/60 p-4 rounded-xl border border-emerald-200 space-y-3.5">
              <div>
                <h4 className="text-sm font-semibold text-slate-900 flex items-center space-x-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  <span>Confirm Issue Resolution with Photo Verification</span>
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  Upload a current photo showing the resolved complaint. Fixy AI will inspect the photo before marking this case as resolved.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-800 mb-1">
                  Resolution Notes / Outcome Description
                </label>
                <textarea
                  rows={2}
                  value={resolverNote}
                  onChange={(e) => setResolverNote(e.target.value)}
                  placeholder="Describe how the authority fixed the issue (e.g. NCWSC sealed pipe burst and restored road margin)..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-800 mb-1">
                  Upload Photo of Resolved Case <span className="text-red-600">*</span>
                </label>

                <div className="space-y-2.5">
                  <label className="cursor-pointer flex items-center justify-center space-x-2 px-4 py-3 rounded-lg border border-dashed border-emerald-400 bg-white hover:bg-emerald-50 text-emerald-800 text-xs font-semibold transition-colors">
                    <Upload className="w-4 h-4 text-emerald-700" />
                    <span>
                      {uploadingResolutionPhoto
                        ? 'Processing image...'
                        : resolutionPhotoUrl
                          ? 'Replace Uploaded Resolution Photo'
                          : 'Upload Image from Device / Camera'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleDeviceImagePick}
                      className="hidden"
                      disabled={uploadingResolutionPhoto || verifyingResolution}
                    />
                  </label>

                  {resolutionPhotoUrl && (
                    <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-slate-950 max-h-48 flex items-center justify-center">
                      <img
                        src={resolutionPhotoUrl}
                        alt="Uploaded Resolution Evidence"
                        className="max-h-48 object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setResolutionPhotoUrl('');
                          setResolveError(null);
                          setAiVerificationResult(null);
                        }}
                        disabled={verifyingResolution}
                        className="absolute top-2 right-2 p-1.5 rounded-md bg-slate-900/80 hover:bg-slate-900 text-white text-xs"
                        title="Remove uploaded image"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {aiVerificationResult && !aiVerificationResult.verified && !resolveError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="font-semibold">AI Verification Rejected</div>
                    {aiVerificationResult.observedState && (
                      <div className="text-red-700">Observed: {aiVerificationResult.observedState}</div>
                    )}
                    <div>{aiVerificationResult.reason}</div>
                  </div>
                </div>
              )}

              {resolveError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="font-semibold">
                      {aiVerificationResult && !aiVerificationResult.verified
                        ? 'AI Verification Did Not Confirm Resolution'
                        : 'Resolution Photo Required'}
                    </div>
                    {aiVerificationResult?.observedState && (
                      <div className="text-red-700">Observed: {aiVerificationResult.observedState}</div>
                    )}
                    <div>{resolveError}</div>
                  </div>
                </div>
              )}

              <div className="flex justify-end space-x-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowResolveForm(false)}
                  disabled={verifyingResolution}
                  className="px-3 py-1.5 text-xs text-slate-600 font-semibold hover:text-slate-900 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadingResolutionPhoto || verifyingResolution || !resolutionPhotoUrl}
                  className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-semibold text-xs inline-flex items-center space-x-1.5 transition-colors"
                >
                  {(uploadingResolutionPhoto || verifyingResolution) && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  <span>
                    {uploadingResolutionPhoto
                      ? 'Processing Photo...'
                      : verifyingResolution
                        ? 'Verifying Photo with AI...'
                        : 'Verify Photo & Mark Resolved'}
                  </span>
                </button>
              </div>
            </form>
          )}

          {/* Comments & Discussion */}
          <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center space-x-1.5">
              <MessageSquare className="w-4 h-4 text-teal-600" />
              <span>Community Comments ({report.comments.length})</span>
            </h3>

            <div className="space-y-3">
              {report.comments.map((c) => (
                <div key={c.id} className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-100 dark:border-slate-800 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-900 dark:text-white">{c.authorName} <span className="text-slate-400 font-normal">@{c.authorUsername}</span></span>
                    <span className="text-[10px] text-slate-400">{new Date(c.timestamp).toLocaleDateString()}</span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300">{c.content}</p>
                </div>
              ))}
            </div>

            {/* Add Comment Form */}
            <form onSubmit={handleCommentSubmit} className="flex items-center space-x-2 pt-2">
              <input
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="Add a community note or update on this issue..."
                className="flex-1 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              />
              <button
                type="submit"
                className="h-10 px-4 rounded-xl bg-teal-700 text-white font-bold text-xs hover:bg-teal-800 flex items-center justify-center space-x-1 shrink-0 transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Post</span>
              </button>
            </form>
          </div>

        </div>
      </div>
    </div>
  );
};
