import React, { useState, useEffect, useMemo, useRef } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, isFirestoreQuotaError } from './firebase';
import { Header } from './components/Header';
import { LandingPage } from './components/LandingPage';
import { PublicFeed } from './components/PublicFeed';
import { InteractiveMap } from './components/InteractiveMap';
import { AuthorityDirectory } from './components/AuthorityDirectory';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { AnonymousPortal } from './components/AnonymousPortal';
import { ReportIssueModal } from './components/ReportIssueModal';
import { ReportDetailModal } from './components/ReportDetailModal';
import { AiAssistantDrawer } from './components/AiAssistantDrawer';
import { AuthModal } from './components/AuthModal';
import { SupportModal } from './components/SupportModal';
import { AboutPage } from './components/AboutPage';
import { TermsPage } from './components/TermsPage';

import { IssueReport, AuthorityInfo, UserProfile } from './types';
import { INITIAL_REPORTS, INITIAL_AUTHORITIES } from './data/initialData';
import { computeAnalyticsStats } from './utils/analytics';
import {
  subscribeToPublicReports,
  fetchPublicReportsFromFirestore,
  createReportInFirestore,
  toggleAffectedInFirestore,
  addCommentInFirestore,
  resolveReportInFirestore,
  updateReportStatusInFirestore,
  deleteReportInFirestore,
  purgeExpiredResolvedReportsInFirestore,
  loadReportsSnapshotCache,
  saveReportsSnapshotCache,
  ResolutionAiVerificationInput
} from './utils/firestoreReports';

function getOrCreateBrowserActorId(): string {
  try {
    const existing = localStorage.getItem('fmc_actor_id');
    if (existing) return existing;
    const created = `guest-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem('fmc_actor_id', created);
    return created;
  } catch {
    return `guest-${Date.now()}`;
  }
}

export default function App() {
  // Navigation State
  const [activeTab, setActiveTab] = useState<string>('home');
  const navigateToTab = (tab: string) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };
  const [language, setLanguage] = useState<'en' | 'sw'>('en');
  const [isDarkMode, setIsDarkMode] = useState<boolean>(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem('fmc_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [syncError, setSyncError] = useState<string | null>(null);

  const isAdmin = currentUser?.email?.toLowerCase() === 'stephenkariuki955@gmail.com';
  const actorId = currentUser?.id || getOrCreateBrowserActorId();

  useEffect(() => {
    if (activeTab === 'admin' && !isAdmin) {
      setActiveTab('landing');
    }
  }, [activeTab, isAdmin]);

  const handleLogin = (user: UserProfile) => {
    setCurrentUser(user);
    try {
      localStorage.setItem('fmc_user', JSON.stringify(user));
    } catch {}
    if (user?.email?.toLowerCase() === 'stephenkariuki955@gmail.com') {
      setActiveTab('admin');
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    try {
      localStorage.removeItem('fmc_user');
    } catch {}
  };

  // Data State (synced live across all users & devices via Firestore)
  const [reports, setReports] = useState<IssueReport[]>(() => {
    const cached = loadReportsSnapshotCache();
    return cached.length > 0 ? cached : INITIAL_REPORTS;
  });
  const [authorities, setAuthorities] = useState<AuthorityInfo[]>(INITIAL_AUTHORITIES);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  // Real-time statistics calculated directly from reports
  const stats = useMemo(() => computeAnalyticsStats(reports, authorities), [reports, authorities]);

  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);

  // Modals State
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [selectedReportDetail, setSelectedReportDetail] = useState<IssueReport | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isSupportModalOpen, setIsSupportModalOpen] = useState(false);

  // Force Light Mode UI/UX on initial load
  useEffect(() => {
    document.documentElement.classList.remove('dark');
  }, []);

  const purgedExpiredIdsRef = useRef<Set<string>>(new Set());
  const pendingExpiredIdsRef = useRef<string[]>([]);

  // Subscribe to Public Reports in Firestore (real-time across all users/devices)
  useEffect(() => {
    const attemptAdminPurge = (candidateIds: string[]) => {
      const user = auth.currentUser;
      if (
        !user ||
        user.email?.toLowerCase() !== 'stephenkariuki955@gmail.com' ||
        !user.emailVerified
      ) {
        return;
      }
      const toDelete = candidateIds.filter((id) => !purgedExpiredIdsRef.current.has(id));
      if (toDelete.length === 0) return;
      toDelete.forEach((id) => purgedExpiredIdsRef.current.add(id));
      purgeExpiredResolvedReportsInFirestore(toDelete).catch(() => {});
    };

    const unsubscribeAuth = onAuthStateChanged(auth, () => {
      if (pendingExpiredIdsRef.current.length > 0) {
        attemptAdminPurge(pendingExpiredIdsRef.current);
      }
    });

    const unsubscribe = subscribeToPublicReports(
      (liveReports) => {
        setReports(liveReports);
        setSelectedReportDetail((prev) =>
          prev ? liveReports.find((r) => r.id === prev.id) || prev : null
        );
        setLastSyncedAt(new Date());
        setSyncError(null);
      },
      (err) => {
        if (isFirestoreQuotaError(err)) {
          const cached = loadReportsSnapshotCache();
          if (cached.length > 0) {
            setReports((prev) => (prev.length > 0 ? prev : cached));
          }
          setSyncError(
            'Cloud database daily free read quota has been reached (resets at midnight Pacific). Showing locally cached reports where available.'
          );
          return;
        }
        console.error('Live report sync error:', err);
        setSyncError('Unable to sync live reports right now. Please check your connection.');
      },
      (expiredIds) => {
        pendingExpiredIdsRef.current = expiredIds;
        attemptAdminPurge(expiredIds);
      }
    );

    fetch('/api/authorities')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setAuthorities(data);
        }
      })
      .catch(() => {});

    return () => {
      unsubscribeAuth();
      unsubscribe();
    };
  }, []);

  // Handle Dark Mode Toggle (Forces Light Mode)
  const toggleDarkMode = () => {
    setIsDarkMode(false);
    document.documentElement.classList.remove('dark');
  };

  // Manual server sync for analytics/public feed
  const handleRefreshSync = async () => {
    try {
      const freshReports = await fetchPublicReportsFromFirestore();
      setReports(freshReports);
      setSelectedReportDetail((prev) =>
        prev ? freshReports.find((r) => r.id === prev.id) || prev : null
      );
      setLastSyncedAt(new Date());
      setSyncError(null);
    } catch (err) {
      if (isFirestoreQuotaError(err)) {
        setSyncError(
          'Cloud database daily free read quota has been reached (resets at midnight Pacific). Showing locally cached reports where available.'
        );
        return;
      }
      console.error('Manual report sync error:', err);
      setSyncError('Unable to sync live reports right now. Please check your connection.');
    }
  };

  // Handle Create Report (persisted globally in Firestore)
  const handleCreateReport = async (reportData: Partial<IssueReport>): Promise<IssueReport> => {
    const created = await createReportInFirestore(reportData, currentUser);
    if (!created.isConfidential) {
      setReports((prev) => {
        const next = prev.some((r) => r.id === created.id) ? prev : [created, ...prev];
        saveReportsSnapshotCache(next);
        return next;
      });
      setLastSyncedAt(new Date());
    }
    return created;
  };

  // Toggle "I'm Affected Too"
  const toggleAffected = async (reportId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const target = reports.find((r) => r.id === reportId);
    if (!target) return;

    try {
      const updated = await toggleAffectedInFirestore(target, actorId);
      setReports((prev) =>
        prev.map((r) =>
          r.id === reportId
            ? { ...r, affectedCount: updated.affectedCount, affectedUserIds: updated.affectedUserIds }
            : r
        )
      );
      if (selectedReportDetail?.id === reportId) {
        setSelectedReportDetail((prev) =>
          prev
            ? { ...prev, affectedCount: updated.affectedCount, affectedUserIds: updated.affectedUserIds }
            : null
        );
      }
      setLastSyncedAt(new Date());
    } catch (err) {
      console.error('Failed to update affected count:', err);
    }
  };

  // Toggle Bookmark
  const toggleBookmark = (reportId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setBookmarkedIds((prev) =>
      prev.includes(reportId) ? prev.filter((id) => id !== reportId) : [...prev, reportId]
    );
  };

  // Add Comment
  const handleAddComment = async (reportId: string, content: string) => {
    const target = reports.find((r) => r.id === reportId);
    if (!target) return;

    const newComment = {
      id: `c-${Date.now()}`,
      authorName: currentUser?.name || 'Concerned Citizen',
      authorUsername: currentUser?.username || 'citizen',
      content,
      timestamp: new Date().toISOString(),
      likes: 0,
      likedBy: []
    };

    try {
      const nextComments = await addCommentInFirestore(target, newComment);
      setReports((prev) =>
        prev.map((r) => (r.id === reportId ? { ...r, comments: nextComments } : r))
      );
      if (selectedReportDetail?.id === reportId) {
        setSelectedReportDetail((prev) => (prev ? { ...prev, comments: nextComments } : null));
      }
      setLastSyncedAt(new Date());
    } catch (err) {
      console.error('Failed to save comment:', err);
    }
  };

  // Mark Report as Resolved (Citizen / Reporter workflow)
  const handleResolveReport = async (
    reportId: string,
    note: string,
    photoUrl: string,
    aiVerification?: ResolutionAiVerificationInput
  ) => {
    const target = reports.find((r) => r.id === reportId);
    if (!target) return;

    try {
      const { resolutionDetails, timeline } = await resolveReportInFirestore(
        target,
        note,
        photoUrl,
        'Original Reporter',
        aiVerification
      );
      setReports((prev) => {
        const next = prev.map((r) =>
          r.id === reportId ? { ...r, status: 'Resolved' as const, resolutionDetails, timeline } : r
        );
        saveReportsSnapshotCache(next);
        return next;
      });
      if (selectedReportDetail?.id === reportId) {
        setSelectedReportDetail((prev) =>
          prev ? { ...prev, status: 'Resolved', resolutionDetails, timeline } : null
        );
      }
      setLastSyncedAt(new Date());
    } catch (err) {
      if (isFirestoreQuotaError(err)) {
        setSyncError('Cloud database daily free quota has been reached (resets at midnight Pacific).');
      } else {
        console.error('Failed to resolve report:', err);
        setSyncError('Unable to mark report as resolved. Please ensure the uploaded photo passes AI verification.');
      }
      throw err;
    }
  };

  // Admin Update Status
  const handleUpdateReportStatus = async (
    reportId: string,
    newStatus: any,
    note?: string,
    photoUrl?: string,
    aiVerification?: ResolutionAiVerificationInput
  ) => {
    const target = reports.find((r) => r.id === reportId);
    if (!target) return;

    try {
      await updateReportStatusInFirestore(target, newStatus, note, photoUrl, aiVerification);
    } catch (err) {
      console.error('Failed to update report status:', err);
      setSyncError(
        'Admin cloud verification required to change status. Connect your Google admin session in the Admin dashboard.'
      );
      throw err;
    }
  };

  // Admin Delete Report
  const handleDeleteReport = async (reportId: string) => {
    try {
      await deleteReportInFirestore(reportId);
      setReports((prev) => {
        const next = prev.filter((r) => r.id !== reportId);
        saveReportsSnapshotCache(next);
        return next;
      });
      if (selectedReportDetail?.id === reportId) {
        setSelectedReportDetail(null);
      }
    } catch (err) {
      console.error('Failed to delete report:', err);
      setSyncError(
        'Admin cloud verification required to delete reports. Connect your Google admin session in the Admin dashboard.'
      );
      throw err;
    }
  };

  // Submit Sensitive / Whistleblower Report Handler
  const handleSubmitSensitiveReport = async (reportData: any) => {
    try {
      return await handleCreateReport(reportData);
    } catch (err) {
      console.error('Failed to submit sensitive report:', err);
      return null;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors font-sans antialiased flex flex-col justify-between selection:bg-teal-500 selection:text-white">
      {/* Top Header & Navigation */}
      <Header
        activeTab={activeTab}
        setActiveTab={navigateToTab}
        language={language}
        setLanguage={setLanguage}
        openReportModal={() => setIsReportModalOpen(true)}
        openAuthModal={() => setIsAuthModalOpen(true)}
        openSupportModal={() => setIsSupportModalOpen(true)}
        user={currentUser}
        isDarkMode={isDarkMode}
        toggleDarkMode={toggleDarkMode}
      />

      {syncError && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4">
          <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between">
            <span>{syncError}</span>
            <button
              type="button"
              onClick={() => setSyncError(null)}
              className="text-amber-800 font-bold hover:underline ml-4"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1">
        {(activeTab === 'home' || activeTab === 'landing') && (
          <LandingPage
            stats={stats}
            reports={reports}
            openReportModal={() => setIsReportModalOpen(true)}
            openReportDetail={(report) => setSelectedReportDetail(report)}
            openSupportModal={() => setIsSupportModalOpen(true)}
            setActiveTab={setActiveTab}
            toggleAffected={toggleAffected}
            language={language}
          />
        )}

        {activeTab === 'feed' && (
          <PublicFeed
            reports={reports}
            openReportDetail={(report) => setSelectedReportDetail(report)}
            toggleAffected={toggleAffected}
            bookmarkedIds={bookmarkedIds}
            toggleBookmark={toggleBookmark}
            language={language}
            openReportModal={() => setIsReportModalOpen(true)}
          />
        )}

        {activeTab === 'anonymous' && (
          <AnonymousPortal
            reports={reports}
            onSubmitSensitiveReport={handleSubmitSensitiveReport}
            openReportDetail={(report) => setSelectedReportDetail(report)}
            language={language}
          />
        )}

        {activeTab === 'map' && (
          <InteractiveMap
            reports={reports}
            openReportDetail={(report) => setSelectedReportDetail(report)}
            language={language}
          />
        )}

        {activeTab === 'directory' && (
          <AuthorityDirectory authorities={authorities} language={language} />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsDashboard
            stats={stats}
            language={language}
            lastSyncedAt={lastSyncedAt}
            onRefreshSync={handleRefreshSync}
          />
        )}

        {activeTab === 'admin' && isAdmin && (
          <AdminDashboard
            reports={reports}
            authorities={authorities}
            openReportDetail={(report) => setSelectedReportDetail(report)}
            onUpdateReportStatus={handleUpdateReportStatus}
            onDeleteReport={handleDeleteReport}
            language={language}
          />
        )}

        {activeTab === 'about' && (
          <AboutPage
            language={language}
            onNavigate={navigateToTab}
            openReportModal={() => setIsReportModalOpen(true)}
          />
        )}

        {activeTab === 'terms' && (
          <TermsPage
            language={language}
            onNavigate={navigateToTab}
          />
        )}
      </main>

      {/* Modals & AI Assistant Floating Drawer */}
      <ReportIssueModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        onSubmitReport={handleCreateReport}
        language={language}
        currentUser={currentUser}
      />

      <ReportDetailModal
        report={selectedReportDetail}
        onClose={() => setSelectedReportDetail(null)}
        toggleAffected={toggleAffected}
        onAddComment={handleAddComment}
        onResolveReport={handleResolveReport}
        language={language}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        language={language}
        currentUser={currentUser}
        onLogin={handleLogin}
        onLogout={handleLogout}
      />

      <SupportModal
        isOpen={isSupportModalOpen}
        onClose={() => setIsSupportModalOpen(false)}
        language={language}
        userEmail={currentUser?.email}
        userName={currentUser?.name}
      />

      <AiAssistantDrawer language={language} />

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-8 px-4 sm:px-6 lg:px-8 mt-12 text-xs text-slate-700">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-2">
            <span className="font-extrabold text-teal-800 font-serif text-sm">
              FixMyCountry 🇰🇪
            </span>
            <span>— Citizen Civic Engagement Engine &amp; Public Transparency Registry.</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 font-semibold text-slate-700">
            <button
              onClick={() => setIsSupportModalOpen(true)}
              className="text-amber-700 hover:underline font-bold flex items-center space-x-1 whitespace-nowrap"
            >
              <span>{language === 'sw' ? 'Tusaidie 💛' : 'Support Us 💛'}</span>
            </button>
            <span aria-hidden="true">·</span>
            <button onClick={() => navigateToTab('about')} className="hover:underline whitespace-nowrap">
              {language === 'sw' ? 'Kuhusu Sisi' : 'About Us'}
            </button>
            <span aria-hidden="true">·</span>
            <button onClick={() => navigateToTab('terms')} className="hover:underline whitespace-nowrap">
              {language === 'sw' ? 'Masharti na Vigezo' : 'Terms & Conditions'}
            </button>
            <span aria-hidden="true">·</span>
            <button onClick={() => navigateToTab('directory')} className="hover:underline whitespace-nowrap">
              {language === 'sw' ? 'Mamlaka' : 'Authority Directory'}
            </button>
            <span aria-hidden="true">·</span>
            <button onClick={() => navigateToTab('analytics')} className="hover:underline whitespace-nowrap">
              {language === 'sw' ? 'Takwimu' : 'Civic Analytics'}
            </button>
            {isAdmin && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  onClick={() => navigateToTab('admin')}
                  className="text-teal-700 font-bold hover:underline whitespace-nowrap"
                >
                  Admin Moderation
                </button>
              </>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
