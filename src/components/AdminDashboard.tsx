import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  AlertOctagon, 
  Building2, 
  Check, 
  X, 
  Trash2, 
  Eye, 
  Search,
  Users,
  Mail,
  MapPin,
  Calendar,
  UserCheck,
  UserX,
  ShieldAlert,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Upload,
  Image as ImageIcon,
  Camera,
  Filter,
  Clock,
  Loader2
} from 'lucide-react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { auth, isVerifiedFirebaseAdminUser, verifyGoogleAdminPopup } from '../firebase';
import { IssueReport, AuthorityInfo, UserProfile } from '../types';
import { compressImageFile, DEFAULT_REPORT_PHOTO_FALLBACK } from '../utils/imageUtils';
import { ResolutionAiVerificationInput } from '../utils/firestoreReports';
import {
  isUploadedRasterImage,
  ResolutionAiVerificationResult,
  verifyResolutionImageWithAi
} from '../utils/resolutionVerification';

interface AdminDashboardProps {
  reports: IssueReport[];
  authorities: AuthorityInfo[];
  openReportDetail: (report: IssueReport) => void;
  onUpdateReportStatus: (
    reportId: string,
    newStatus: any,
    note?: string,
    photoUrl?: string,
    aiVerification?: ResolutionAiVerificationInput
  ) => Promise<void> | void;
  onDeleteReport: (reportId: string) => Promise<void> | void;
  language: 'en' | 'sw';
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  reports,
  authorities,
  openReportDetail,
  onUpdateReportStatus,
  onDeleteReport,
  language
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'reports' | 'moderation' | 'users' | 'authorities'>('reports');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [usersList, setUsersList] = useState<any[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userActionNotice, setUserActionNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [reportActionNotice, setReportActionNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDeleteReport, setPendingDeleteReport] = useState<{ id: string; refNum: string; title: string } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pendingSuspensionUser, setPendingSuspensionUser] = useState<{
    user: any;
    isCurrentlySuspended: boolean;
    reason: string;
  } | null>(null);
  const [updatingSuspension, setUpdatingSuspension] = useState(false);

  // Admin Resolve Modal with Device Image Upload & AI Verification
  const [resolvingReport, setResolvingReport] = useState<IssueReport | null>(null);
  const [resolveNote, setResolveNote] = useState('');
  const [resolvePhotoUrl, setResolvePhotoUrl] = useState('');
  const [uploadingResolvePhoto, setUploadingResolvePhoto] = useState(false);
  const [verifyingResolvePhoto, setVerifyingResolvePhoto] = useState(false);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [resolveAiResult, setResolveAiResult] = useState<ResolutionAiVerificationResult | null>(null);

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(auth.currentUser);
  const [connectingAdminAuth, setConnectingAdminAuth] = useState(false);
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
      if (isVerifiedFirebaseAdminUser(u)) {
        setAdminAuthError(null);
      }
    });
  }, []);

  const isFirebaseAdminVerified = isVerifiedFirebaseAdminUser(firebaseUser);

  const ensureFirebaseAdminSession = async (): Promise<boolean> => {
    if (isFirebaseAdminVerified) {
      setAdminAuthError(null);
      return true;
    }
    setAdminAuthError(null);
    setConnectingAdminAuth(true);
    try {
      const verifiedUser = await verifyGoogleAdminPopup();
      setFirebaseUser(verifiedUser);
      return true;
    } catch (err: any) {
      setAdminAuthError(
        err?.message || 'Unable to verify Google Admin session. Please try again.'
      );
      return false;
    } finally {
      setConnectingAdminAuth(false);
    }
  };

  // Handle device file upload for resolution evidence
  const handleDeviceImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setResolveError(null);
    setResolveAiResult(null);

    if (file.type && !file.type.startsWith('image/')) {
      setResolveError('Please select a photo file (JPEG, PNG, or WebP) showing the resolved case.');
      return;
    }

    setUploadingResolvePhoto(true);
    try {
      const compressed = await compressImageFile(file);
      if (!isUploadedRasterImage(compressed)) {
        setResolveError('Please select a valid JPEG, PNG, or WebP photo from your device.');
        return;
      }
      setResolvePhotoUrl(compressed);
    } catch (err: any) {
      setResolveError(err?.message || 'Unable to process the selected image.');
    } finally {
      setUploadingResolvePhoto(false);
    }
  };

  const handleOpenResolveModal = (report: IssueReport) => {
    setResolvingReport(report);
    setResolveNote(`Issue ${report.referenceNumber} resolved and verified with photo evidence.`);
    setResolvePhotoUrl('');
    setResolveError(null);
    setResolveAiResult(null);
  };

  const handleConfirmResolve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvingReport || uploadingResolvePhoto || verifyingResolvePhoto) return;

    setResolveError(null);
    if (!isUploadedRasterImage(resolvePhotoUrl)) {
      setResolveError('Please upload a photo showing the resolved complaint before confirming.');
      return;
    }

    const ok = await ensureFirebaseAdminSession();
    if (!ok) {
      setResolveError('Google Admin verification is required before marking a report resolved.');
      return;
    }

    setVerifyingResolvePhoto(true);
    setResolveAiResult(null);
    try {
      const result = await verifyResolutionImageWithAi(
        resolvingReport,
        resolvePhotoUrl,
        resolveNote
      );
      setResolveAiResult(result);

      if (!result.verified) {
        setResolveError(result.reason);
        return;
      }

      await onUpdateReportStatus(resolvingReport.id, 'Resolved', resolveNote, resolvePhotoUrl, {
        verified: true,
        confidence: result.confidence,
        note: result.reason
      });
      setResolvingReport(null);
    } catch (err: any) {
      setResolveError(err?.message || 'Unable to verify resolution image right now.');
    } finally {
      setVerifyingResolvePhoto(false);
    }
  };

  // Fetch registered users from protected backend API with verified Firebase Admin token
  const fetchUsers = async (interactive = false) => {
    setUserActionNotice(null);
    if (!isFirebaseAdminVerified) {
      if (!interactive) return;
      const ok = await ensureFirebaseAdminSession();
      if (!ok) return;
    }

    const activeUser = auth.currentUser;
    if (!activeUser) return;

    setLoadingUsers(true);
    try {
      const token = await activeUser.getIdToken();
      const res = await fetch('/api/admin/users', {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setUsersList(data);
      } else {
        const err = await res.json().catch(() => ({}));
        setUserActionNotice({
          type: 'error',
          text: err.error || 'Administrator authorization is required to view registered accounts.'
        });
      }
    } catch (err) {
      console.error('Failed to fetch admin users list:', err);
      setUserActionNotice({
        type: 'error',
        text: 'Unable to load registered users right now.'
      });
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    if (activeSubTab === 'users' && isFirebaseAdminVerified) {
      fetchUsers(false);
    }
  }, [activeSubTab, isFirebaseAdminVerified]);

  const handleDeleteClick = (reportId: string, refNum: string, title = '') => {
    if (deletingId) return;
    setDeleteError(null);
    setReportActionNotice(null);
    setPendingDeleteReport({ id: reportId, refNum, title });
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteReport || deletingId) return;
    setDeleteError(null);

    const ok = await ensureFirebaseAdminSession();
    if (!ok) {
      setDeleteError('Google Admin verification (stephenkariuki955@gmail.com) is required before deleting a report.');
      return;
    }

    const target = pendingDeleteReport;
    setDeletingId(target.id);
    try {
      await onDeleteReport(target.id);
      setPendingDeleteReport(null);
      setReportActionNotice({
        type: 'success',
        text: `Report ${target.refNum || target.id} was deleted permanently.`
      });
    } catch (err: any) {
      setDeleteError(err?.message || 'Unable to delete this report. Please verify Google Admin and try again.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleUserSuspension = (user: any) => {
    if (user.email === 'stephenkariuki955@gmail.com') {
      setUserActionNotice({ type: 'error', text: 'Main administrator account cannot be suspended.' });
      return;
    }
    setUserActionNotice(null);
    setPendingSuspensionUser({
      user,
      isCurrentlySuspended: !!user.isSuspended,
      reason: 'Violation of community reporting guidelines'
    });
  };

  const handleConfirmUserSuspension = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingSuspensionUser || updatingSuspension) return;

    const ok = await ensureFirebaseAdminSession();
    if (!ok || !auth.currentUser) {
      setPendingSuspensionUser(null);
      return;
    }

    const { user, isCurrentlySuspended, reason } = pendingSuspensionUser;
    setUpdatingSuspension(true);
    try {
      const token = await auth.currentUser.getIdToken();
      const res = await fetch(`/api/admin/users/${user.id}/toggle-suspension`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          isSuspended: !isCurrentlySuspended,
          suspensionReason: isCurrentlySuspended ? '' : (reason.trim() || 'Violation of community reporting guidelines')
        })
      });
      if (res.ok) {
        const data = await res.json();
        setPendingSuspensionUser(null);
        setUserActionNotice({ type: 'success', text: data.message || 'User account status updated.' });
        fetchUsers(false);
      } else {
        const err = await res.json().catch(() => ({}));
        setUserActionNotice({ type: 'error', text: err.error || 'Failed to update user status.' });
        setPendingSuspensionUser(null);
      }
    } catch (err) {
      console.error('Error toggling suspension:', err);
      setUserActionNotice({ type: 'error', text: 'Error updating user suspension status.' });
      setPendingSuspensionUser(null);
    } finally {
      setUpdatingSuspension(false);
    }
  };

  // Flagged / Moderation queue reports
  const pendingReports = reports.filter(r => r.status === 'Reported' || r.status === 'Verified');

  // Active unresolved reports
  const activeUnresolvedReports = reports.filter(r => r.status !== 'Resolved' && r.status !== 'Closed');

  // Filtered reports for search & status filter
  const filteredReports = reports.filter(r => {
    if (statusFilter !== 'All' && r.status !== statusFilter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      r.referenceNumber.toLowerCase().includes(q) ||
      r.title.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q) ||
      r.location?.town?.toLowerCase().includes(q) ||
      r.location?.county?.toLowerCase().includes(q) ||
      r.reporter?.name?.toLowerCase().includes(q) ||
      r.reporter?.username?.toLowerCase().includes(q)
    );
  });

  // Filtered users for search
  const filteredUsers = usersList.filter(u => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      u.name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.username?.toLowerCase().includes(q) ||
      u.county?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-teal-700 dark:text-teal-400 text-xs font-bold uppercase tracking-wider mb-1">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Administrator Control Dashboard (stephenkariuki955@gmail.com)</span>
          </div>
          <h1 className="text-3xl font-bold font-serif text-slate-900 dark:text-white">
            Civic Platform &amp; User Moderation
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Manage reported civic cases, view all registered citizens and contact details, and delete invalid reports.
          </p>
        </div>

        {/* Sub-tab Toggle */}
        <div className="flex flex-wrap bg-slate-100 dark:bg-slate-800 p-1 rounded-xl self-start sm:self-auto text-xs font-bold gap-1">
          <button
            onClick={() => setActiveSubTab('moderation')}
            className={`px-3.5 py-2 rounded-lg transition-all ${activeSubTab === 'moderation' ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 shadow' : 'text-slate-500 hover:text-slate-900'}`}
          >
            Pending Queue ({pendingReports.length})
          </button>
          <button
            onClick={() => setActiveSubTab('reports')}
            className={`px-3.5 py-2 rounded-lg transition-all ${activeSubTab === 'reports' ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 shadow' : 'text-slate-500 hover:text-slate-900'}`}
          >
            All Cases ({reports.length})
          </button>
          <button
            onClick={() => setActiveSubTab('users')}
            className={`px-3.5 py-2 rounded-lg transition-all ${activeSubTab === 'users' ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 shadow' : 'text-slate-500 hover:text-slate-900'}`}
          >
            Registered Users ({usersList.length > 0 ? usersList.length : '...'})
          </button>
          <button
            onClick={() => setActiveSubTab('authorities')}
            className={`px-3.5 py-2 rounded-lg transition-all ${activeSubTab === 'authorities' ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 shadow' : 'text-slate-500 hover:text-slate-900'}`}
          >
            Authorities ({authorities.length})
          </button>
        </div>
      </div>

      {!isFirebaseAdminVerified && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-3 text-xs text-amber-900">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <strong className="block font-bold">Verify Google Admin Session for Cloud Moderation</strong>
              <span className="text-amber-800">
                Sign in once with your Google admin account (stephenkariuki955@gmail.com) to update case statuses or delete reports in the cloud database.
              </span>
            </div>
            <button
              type="button"
              onClick={ensureFirebaseAdminSession}
              disabled={connectingAdminAuth}
              className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold shrink-0 transition-colors disabled:opacity-50"
            >
              {connectingAdminAuth ? 'Verifying...' : 'Verify Google Admin'}
            </button>
          </div>
          {adminAuthError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start justify-between gap-3">
              <div className="flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{adminAuthError}</span>
              </div>
              <button
                type="button"
                onClick={() => setAdminAuthError(null)}
                className="text-[11px] font-bold text-rose-700 hover:underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      )}

      {/* Global Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            activeSubTab === 'users' ? "Search users by name, email, or county..." : "Search cases by reference, title, location..."
          }
          className="w-full pl-10 pr-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500"
        />
      </div>

      {reportActionNotice && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold flex items-center justify-between ${
            reportActionNotice.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-red-50 border border-red-200 text-red-800'
          }`}
        >
          <span>{reportActionNotice.text}</span>
          <button
            type="button"
            onClick={() => setReportActionNotice(null)}
            className="ml-3 text-[11px] font-bold hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Moderation Queue SubTab */}
      {activeSubTab === 'moderation' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
          <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center space-x-2">
            <AlertOctagon className="w-5 h-5 text-amber-600" />
            <span>Reports Awaiting Verification &amp; Authority Dispatch</span>
          </h3>

          {pendingReports.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-xs font-medium">
              No pending reports awaiting moderation. All cases are dispatched or verified!
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {pendingReports.map((report) => (
                <div key={report.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 max-w-xl">
                    <div className="flex items-center space-x-2 text-xs">
                      <span className="font-mono font-bold text-teal-600">{report.referenceNumber}</span>
                      <span className="text-slate-400">•</span>
                      <span className="font-bold text-slate-700 dark:text-slate-300">{report.category}</span>
                      <span className="text-slate-400">•</span>
                      <span className="text-slate-500">{report.location.town}, {report.location.county}</span>
                    </div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">{report.title}</h4>
                    <p className="text-xs text-slate-500 line-clamp-1">{report.description}</p>
                    <div className="text-[11px] text-teal-700 dark:text-teal-400 font-semibold">
                      Assigned Authority: {report.authority?.name || 'Auto-Matching'}
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => openReportDetail(report)}
                      className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold flex items-center space-x-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Inspect</span>
                    </button>

                    <button
                      onClick={async () => {
                        const ok = await ensureFirebaseAdminSession();
                        if (ok) onUpdateReportStatus(report.id, 'Sent to Authority');
                      }}
                      className="px-3 py-2 rounded-lg bg-teal-700 text-white text-xs font-bold hover:bg-teal-800 flex items-center space-x-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Dispatch to Authority</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteClick(report.id, report.referenceNumber, report.title)}
                      disabled={deletingId === report.id}
                      className="p-2 rounded-lg bg-red-50 text-red-600 dark:bg-red-950/60 text-xs font-bold hover:bg-red-100 dark:hover:bg-red-900/60 transition-colors disabled:opacity-50"
                      title="Delete Report"
                    >
                      {deletingId === report.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* All Reports Management SubTab with Delete Privilege & Status Filters */}
      {activeSubTab === 'reports' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center space-x-2">
                <ShieldCheck className="w-5 h-5 text-teal-600" />
                <span>All Reported Civic Cases ({filteredReports.length})</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Admin privilege: Inspect, update status, upload resolution evidence, or delete invalid reports.
              </p>
            </div>

            {/* Status Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl text-xs font-bold">
              <span className="text-[10px] text-slate-400 px-2 flex items-center space-x-1">
                <Filter className="w-3 h-3" />
                <span>Status:</span>
              </span>
              {['All', 'Reported', 'Verified', 'Sent to Authority', 'In Progress', 'Acknowledged', 'Resolved'].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    statusFilter === st
                      ? 'bg-teal-700 text-white shadow'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* 3-Day Auto Delete Notice Banner */}
          <div className="p-3 bg-teal-50/60 dark:bg-teal-950/30 rounded-xl border border-teal-200 dark:border-teal-800/60 text-xs text-teal-900 dark:text-teal-200 flex items-center justify-between">
            <span className="flex items-center space-x-2">
              <Clock className="w-4 h-4 text-teal-600 shrink-0" />
              <span><strong>Auto-Cleanup Policy:</strong> Resolved cases are automatically purged from the system after <strong>3 days</strong> of verified resolution.</span>
            </span>
            <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300">3 Days Active</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase text-[10px] font-bold">
                <tr>
                  <th className="p-3">Reference #</th>
                  <th className="p-3">Title &amp; Category</th>
                  <th className="p-3">Location</th>
                  <th className="p-3">Reporter</th>
                  <th className="p-3">Assigned Authority</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions &amp; Evidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredReports.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400 font-medium text-xs">
                      No reported cases found matching the search or status criteria.
                    </td>
                  </tr>
                ) : (
                  filteredReports.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                      <td className="p-3 font-mono font-bold text-teal-600">{r.referenceNumber}</td>
                      <td className="p-3 max-w-xs">
                        <div className="flex items-center space-x-2.5">
                          <img
                            src={r.photos?.[0] || DEFAULT_REPORT_PHOTO_FALLBACK}
                            alt={r.title}
                            className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-100"
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              const img = e.currentTarget;
                              if (img.src !== DEFAULT_REPORT_PHOTO_FALLBACK) {
                                img.src = DEFAULT_REPORT_PHOTO_FALLBACK;
                              }
                            }}
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 dark:text-white truncate">{r.title}</div>
                            <div className="text-[10px] text-slate-400 font-semibold">
                              {r.category} {r.photos?.length > 1 ? `• ${r.photos.length} photos` : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3">{r.location?.town || 'N/A'}, {r.location?.county || 'N/A'}</td>
                      <td className="p-3">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">{r.reporter?.name || 'Citizen'}</div>
                        <div className="text-[10px] text-slate-400">@{r.reporter?.username || 'citizen'}</div>
                      </td>
                      <td className="p-3 font-semibold text-teal-700 dark:text-teal-400 max-w-xs truncate">
                        {r.authority?.name || 'Unassigned'}
                      </td>
                      <td className="p-3">
                        <div className="flex items-center space-x-1.5">
                          <select
                            value={r.status}
                            onChange={async (e) => {
                              const newSt = e.target.value;
                              if (newSt === 'Resolved') {
                                handleOpenResolveModal(r);
                              } else {
                                const ok = await ensureFirebaseAdminSession();
                                if (ok) onUpdateReportStatus(r.id, newSt);
                              }
                            }}
                            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-bold bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                          >
                            <option value="Reported">Reported</option>
                            <option value="Verified">Verified</option>
                            <option value="Sent to Authority">Sent to Authority</option>
                            <option value="Acknowledged">Acknowledged</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Resolved">Resolved</option>
                          </select>

                          {r.status !== 'Resolved' && (
                            <button
                              type="button"
                              onClick={() => handleOpenResolveModal(r)}
                              className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] shadow flex items-center space-x-1 shrink-0"
                              title="Resolve with evidence image"
                            >
                              <Upload className="w-3 h-3" />
                              <span>Resolve</span>
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <button
                            onClick={() => openReportDetail(r)}
                            className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-teal-700 dark:text-teal-400 font-bold hover:underline"
                          >
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteClick(r.id, r.referenceNumber, r.title)}
                            disabled={deletingId === r.id}
                            className="p-1.5 rounded bg-red-50 hover:bg-red-100 dark:bg-red-950/60 text-red-600 dark:hover:bg-red-900/60 transition-colors disabled:opacity-50"
                            title="Delete Report permanently"
                          >
                            {deletingId === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Registered Users View SubTab */}
      {activeSubTab === 'users' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center space-x-2">
                <Users className="w-5 h-5 text-teal-600" />
                <span>Registered Platform Users ({filteredUsers.length})</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Full list of users registered on FixMyCountry with their email addresses, names, and counties.
              </p>
            </div>

            <button
              onClick={() => fetchUsers(true)}
              className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-teal-600 flex items-center space-x-1 text-xs font-bold"
              title="Refresh users list"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingUsers ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {userActionNotice && (
            <div
              className={`p-3 rounded-xl text-xs font-semibold flex items-center justify-between ${
                userActionNotice.type === 'success'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border border-red-200 text-red-800'
              }`}
            >
              <span>{userActionNotice.text}</span>
              <button
                type="button"
                onClick={() => setUserActionNotice(null)}
                className="ml-3 text-[11px] font-bold hover:underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {!isFirebaseAdminVerified && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-center justify-between gap-3">
              <span>Verify your Google Admin session above to inspect and manage registered user accounts.</span>
              <button
                type="button"
                onClick={() => fetchUsers(true)}
                className="px-3 py-1.5 rounded-lg bg-teal-700 text-white font-bold shrink-0 hover:bg-teal-800 transition-colors"
              >
                Verify &amp; Load Users
              </button>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase text-[10px] font-bold">
                <tr>
                  <th className="p-3">User / Name</th>
                  <th className="p-3">Contact Detail (Email)</th>
                  <th className="p-3">County Location</th>
                  <th className="p-3">Joined Date</th>
                  <th className="p-3">Account Status</th>
                  <th className="p-3 text-right">Admin Privileges</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                    <td className="p-3">
                      <div className="font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                        <span>{user.name}</span>
                        {user.email === 'stephenkariuki955@gmail.com' && (
                          <span className="px-1.5 py-0.5 text-[9px] font-bold bg-amber-100 text-amber-800 rounded">
                            ADMIN
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400">@{user.username}</div>
                    </td>

                    <td className="p-3">
                      <div className="flex items-center space-x-1.5 text-teal-700 dark:text-teal-400 font-bold">
                        <Mail className="w-3.5 h-3.5 shrink-0" />
                        <a href={`mailto:${user.email}`} className="hover:underline">
                          {user.email}
                        </a>
                      </div>
                    </td>

                    <td className="p-3">
                      <div className="flex items-center space-x-1 text-slate-600 dark:text-slate-300">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        <span>{user.county || 'Kenya'}</span>
                      </div>
                    </td>

                    <td className="p-3 text-slate-600 dark:text-slate-300 font-medium">
                      <div className="flex items-center space-x-1.5">
                        <Calendar className="w-3.5 h-3.5 text-teal-600" />
                        <span>
                          {user.joinedDate
                            ? new Date(user.joinedDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
                            : new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </span>
                      </div>
                    </td>

                    <td className="p-3">
                      {user.isSuspended ? (
                        <div className="space-y-0.5">
                          <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 text-[10px] font-bold flex items-center space-x-1 w-max">
                            <UserX className="w-3 h-3" />
                            <span>Suspended</span>
                          </span>
                          {user.suspensionReason && (
                            <div className="text-[10px] text-red-600 dark:text-red-400 font-medium truncate max-w-[150px]" title={user.suspensionReason}>
                              {user.suspensionReason}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[10px] font-bold flex items-center space-x-1 w-max">
                          <UserCheck className="w-3 h-3" />
                          <span>Active Citizen</span>
                        </span>
                      )}
                    </td>

                    <td className="p-3 text-right">
                      {user.email === 'stephenkariuki955@gmail.com' ? (
                        <span className="text-[10px] text-slate-400 italic">Protected Admin</span>
                      ) : (
                        <button
                          onClick={() => handleToggleUserSuspension(user)}
                          className={`px-2.5 py-1 rounded text-xs font-bold transition-colors flex items-center space-x-1 ml-auto ${
                            user.isSuspended
                              ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-red-50 hover:bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-300'
                          }`}
                        >
                          {user.isSuspended ? (
                            <>
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Reactivate</span>
                            </>
                          ) : (
                            <>
                              <UserX className="w-3.5 h-3.5" />
                              <span>Suspend User</span>
                            </>
                          )}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Authorities Directory Admin SubTab */}
      {activeSubTab === 'authorities' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
          <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center space-x-2">
            <Building2 className="w-5 h-5 text-teal-600" />
            <span>Registered Authorities Database</span>
          </h3>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {authorities.map((auth) => (
              <div key={auth.id} className="py-3 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">{auth.name}</div>
                  <div className="text-slate-500">{auth.department} ({auth.level} Level) • {auth.email}</div>
                  <div className="text-[11px] text-teal-600 dark:text-teal-400 font-semibold mt-0.5">
                    Phone Hotline: {auth.phone}
                  </div>
                </div>

                <span className="px-2.5 py-1 rounded-full bg-green-100 text-green-800 text-[10px] font-bold">
                  Verified Active
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Admin Resolve Modal with Device Evidence Image Upload */}
      {resolvingReport && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-lg rounded-3xl p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  Resolve Case &amp; Upload Evidence Proof
                </h3>
              </div>
              <button
                onClick={() => setResolvingReport(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
              <div><span className="font-bold text-slate-900 dark:text-white">Ref #:</span> <span className="font-mono text-teal-600 font-bold">{resolvingReport.referenceNumber}</span></div>
              <div><span className="font-bold text-slate-900 dark:text-white">Issue:</span> {resolvingReport.title}</div>
              <div><span className="font-bold text-slate-900 dark:text-white">Location:</span> {resolvingReport.location?.town}, {resolvingReport.location?.county}</div>
            </div>

            <form onSubmit={handleConfirmResolve} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                  Resolution Notes / Official Outcome Summary
                </label>
                <textarea
                  rows={2}
                  value={resolveNote}
                  onChange={(e) => setResolveNote(e.target.value)}
                  placeholder="Describe the completed work (e.g. NCWSC repaired burst main pipe and restored road margin)..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium focus:ring-2 focus:ring-emerald-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                  Upload Photo of Resolved Case <span className="text-red-600">*</span>
                </label>

                <div className="space-y-2">
                  <label className="cursor-pointer flex items-center justify-center space-x-2 px-4 py-3 rounded-xl border-2 border-dashed border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 text-xs font-bold hover:bg-emerald-100/50 transition-colors shadow-sm">
                    <Upload className="w-4 h-4 text-emerald-600" />
                    <span>
                      {uploadingResolvePhoto
                        ? 'Processing Image...'
                        : resolvePhotoUrl
                          ? 'Replace Uploaded Device Image'
                          : 'Pick Image from Device / Gallery / Camera'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleDeviceImagePick}
                      className="hidden"
                      disabled={uploadingResolvePhoto || verifyingResolvePhoto}
                    />
                  </label>

                  {resolvePhotoUrl && (
                    <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-950 max-h-48 flex items-center justify-center">
                      <img
                        src={resolvePhotoUrl}
                        alt="Resolution Evidence Preview"
                        className="max-h-48 object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setResolvePhotoUrl('');
                          setResolveError(null);
                          setResolveAiResult(null);
                        }}
                        disabled={verifyingResolvePhoto}
                        className="absolute top-2 right-2 p-1.5 rounded-md bg-slate-900/90 text-white hover:bg-slate-900"
                        title="Remove image"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {resolveError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 flex items-start space-x-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="font-bold">
                      {resolveAiResult && !resolveAiResult.verified
                        ? 'AI Verification Did Not Confirm Resolution'
                        : 'Resolution Verification Error'}
                    </div>
                    {resolveAiResult?.observedState && (
                      <div className="text-red-700">Observed: {resolveAiResult.observedState}</div>
                    )}
                    <div>{resolveError}</div>
                  </div>
                </div>
              )}

              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-800/60 text-[11px] text-amber-900 dark:text-amber-200 flex items-start space-x-2">
                <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>AI verifies every uploaded resolution photo before marking a case Resolved.</span>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setResolvingReport(null)}
                  disabled={verifyingResolvePhoto}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadingResolvePhoto || verifyingResolvePhoto || !resolvePhotoUrl}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs shadow flex items-center space-x-1.5"
                >
                  {uploadingResolvePhoto || verifyingResolvePhoto ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>
                    {uploadingResolvePhoto
                      ? 'Processing Photo...'
                      : verifyingResolvePhoto
                        ? 'Verifying Photo with AI...'
                        : 'Verify Photo & Mark Resolved'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Report Confirmation Modal (iframe-safe replacement for window.confirm) */}
      {pendingDeleteReport && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2 text-red-600">
                <Trash2 className="w-5 h-5" />
                <h3 className="font-bold text-base text-slate-900">Delete Report Permanently</h3>
              </div>
              <button
                type="button"
                onClick={() => !deletingId && setPendingDeleteReport(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-slate-600 space-y-2">
              <p>
                Are you sure you want to permanently delete report{' '}
                <span className="font-mono font-bold text-slate-900">
                  {pendingDeleteReport.refNum || pendingDeleteReport.id}
                </span>
                ? This action cannot be undone.
              </p>
              {pendingDeleteReport.title && (
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold text-slate-800">
                  {pendingDeleteReport.title}
                </div>
              )}
            </div>

            {deleteError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPendingDeleteReport(null)}
                disabled={Boolean(deletingId)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={Boolean(deletingId)}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow flex items-center space-x-1.5 disabled:opacity-50"
              >
                {deletingId ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>{deletingId ? 'Deleting...' : 'Delete Permanently'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Suspend / Reactivate User Confirmation Modal */}
      {pendingSuspensionUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmUserSuspension}
            className="bg-white rounded-3xl border border-slate-200 w-full max-w-md p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-base text-slate-900">
                {pendingSuspensionUser.isCurrentlySuspended ? 'Reactivate User Account' : 'Suspend User Account'}
              </h3>
              <button
                type="button"
                onClick={() => !updatingSuspension && setPendingSuspensionUser(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              {pendingSuspensionUser.isCurrentlySuspended
                ? `Restore platform access for ${pendingSuspensionUser.user.name} (${pendingSuspensionUser.user.email})?`
                : `Enter a suspension reason for ${pendingSuspensionUser.user.name} (${pendingSuspensionUser.user.email}):`}
            </p>

            {!pendingSuspensionUser.isCurrentlySuspended && (
              <input
                type="text"
                value={pendingSuspensionUser.reason}
                onChange={(e) =>
                  setPendingSuspensionUser((prev) => (prev ? { ...prev, reason: e.target.value } : null))
                }
                placeholder="Violation of community reporting guidelines"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:ring-2 focus:ring-teal-500 outline-none"
                required
              />
            )}

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPendingSuspensionUser(null)}
                disabled={updatingSuspension}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updatingSuspension}
                className={`px-4 py-2 rounded-xl text-white font-bold text-xs shadow disabled:opacity-50 ${
                  pendingSuspensionUser.isCurrentlySuspended
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {updatingSuspension
                  ? 'Updating...'
                  : pendingSuspensionUser.isCurrentlySuspended
                    ? 'Reactivate Account'
                    : 'Suspend Account'}
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
};
