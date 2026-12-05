import React, { useState, useEffect, useMemo } from 'react';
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

import { IssueReport, AuthorityInfo, AnalyticsStats, UserProfile } from './types';
import { INITIAL_REPORTS, INITIAL_AUTHORITIES } from './data/initialData';
import { computeAnalyticsStats } from './utils/analytics';
import { getAuthorityForCategory, filterActiveReports } from './utils/authorityMatcher';

export default function App() {
  // Navigation State
  const [activeTab, setActiveTab] = useState<string>('home');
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

  const isAdmin = currentUser?.email?.toLowerCase() === 'stephenkariuki955@gmail.com';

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

  // Data State
  const [reports, setReports] = useState<IssueReport[]>(INITIAL_REPORTS);
  const [authorities, setAuthorities] = useState<AuthorityInfo[]>(INITIAL_AUTHORITIES);
  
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

  // Fetch Reports and Authorities from Server on Mount
  useEffect(() => {
    fetch('/api/reports')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          // Align authority with category + county + location, and filter out resolved reports > 7 days old
          const processed = filterActiveReports(data).map(r => ({
            ...r,
            authority: r.authority || getAuthorityForCategory(r.category, r.location?.county, {
              title: r.title,
              description: r.description,
              locationText: `${r.location?.town || ''} ${r.location?.address || ''} ${r.location?.ward || ''} ${r.location?.constituency || ''}`
            })
          }));
          setReports(processed);
        }
      })
      .catch(err => console.error('Failed to load reports API:', err));

    fetch('/api/authorities')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setAuthorities(data);
        }
      })
      .catch(err => console.error('Failed to load authorities API:', err));
  }, []);

  // Handle Dark Mode Toggle (Forces Light Mode)
  const toggleDarkMode = () => {
    setIsDarkMode(false);
    document.documentElement.classList.remove('dark');
  };

  // Handle Create Report
  const handleCreateReport = async (reportData: Partial<IssueReport>) => {
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reportData)
      });
      const newReport = await res.json();
      if (newReport && newReport.id) {
        setReports(prev => [newReport, ...prev]);
      }
    } catch (err) {
      console.error('Failed to post report to server, adding locally:', err);
      const fallbackReport: IssueReport = {
        id: `fmc-${Date.now()}`,
        referenceNumber: `FMC-2026-${reportData.location?.county?.substring(0,3).toUpperCase() || 'NBI'}-${Math.floor(1000 + Math.random() * 9000)}`,
        title: reportData.title || 'Civic Infrastructure Defect',
        description: reportData.description || 'Reported by citizen',
        category: reportData.category || 'Pothole',
        urgency: reportData.urgency || 'Medium',
        status: 'Sent to Authority',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        photos: (reportData.photos && reportData.photos.length > 0) ? reportData.photos : [],
        location: reportData.location || {
          latitude: 0,
          longitude: 0,
          county: 'General',
          constituency: '',
          ward: '',
          town: '',
          address: ''
        },
        authority: reportData.authority || INITIAL_AUTHORITIES[0],
        reporter: {
          id: currentUser?.id || (reportData.reporter?.id || 'anon'),
          name: currentUser?.name || (reportData.reporter?.name || 'Citizen Reporter'),
          username: currentUser?.username || (reportData.reporter?.username || 'citizen'),
          isAnonymous: !!reportData.reporter?.isAnonymous
        },
        affectedCount: 1,
        affectedUserIds: currentUser?.id ? [currentUser.id] : [],
        views: 12,
        comments: [],
        timeline: [
          {
            id: 't-1',
            status: 'Reported',
            timestamp: new Date().toISOString(),
            actor: 'Reporting Citizen',
            note: 'Issue reported by citizen.'
          }
        ],
        complaintTextEn: reportData.complaintTextEn || 'OFFICIAL COMPLAINT',
        complaintTextSw: reportData.complaintTextSw || 'LALAMIKO RASMI',
        aiAnalysis: reportData.aiAnalysis || {
          confidenceScore: 92,
          detectedIssue: reportData.category || 'Pothole',
          severityRating: 6,
          urgencyRecommended: reportData.urgency || 'Medium',
          isDuplicateNearby: false,
          moderationPassed: true,
          detectedObjects: ['Infrastructure Defect'],
          suggestedCategory: reportData.category || 'Pothole',
          summary: 'Citizen reported defect analyzed.'
        }
      };
      setReports(prev => [fallbackReport, ...prev]);
    }
  };

  // Toggle "I'm Affected Too"
  const toggleAffected = async (reportId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setReports(prev =>
      prev.map(r => r.id === reportId ? { ...r, affectedCount: r.affectedCount + 1 } : r)
    );
    if (selectedReportDetail?.id === reportId) {
      setSelectedReportDetail(prev => prev ? { ...prev, affectedCount: prev.affectedCount + 1 } : null);
    }
    fetch(`/api/reports/${reportId}/affected`, { method: 'POST' }).catch(() => {});
  };

  // Toggle Bookmark
  const toggleBookmark = (reportId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setBookmarkedIds(prev =>
      prev.includes(reportId) ? prev.filter(id => id !== reportId) : [...prev, reportId]
    );
  };

  // Add Comment
  const handleAddComment = async (reportId: string, content: string) => {
    const newComment = {
      id: `c-${Date.now()}`,
      authorName: currentUser?.name || 'Concerned Citizen',
      authorUsername: currentUser?.username || 'citizen',
      content,
      timestamp: new Date().toISOString()
    };

    setReports(prev =>
      prev.map(r => r.id === reportId ? { ...r, comments: [...r.comments, newComment] } : r)
    );

    if (selectedReportDetail?.id === reportId) {
      setSelectedReportDetail(prev => prev ? { ...prev, comments: [...prev.comments, newComment] } : null);
    }

    fetch(`/api/reports/${reportId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newComment)
    }).catch(() => {});
  };

  // Mark Report as Resolved
  const handleResolveReport = async (reportId: string, note: string, photoUrl: string) => {
    const resolutionDetails = {
      resolvedAt: new Date().toISOString(),
      resolverNote: note,
      resolutionPhotoUrl: photoUrl
    };

    setReports(prev =>
      prev.map(r => r.id === reportId ? {
        ...r,
        status: 'Resolved',
        resolutionDetails,
        timeline: [
          ...r.timeline,
          {
            id: `t-${Date.now()}`,
            status: 'Resolved',
            timestamp: new Date().toISOString(),
            note
          }
        ]
      } : r)
    );

    if (selectedReportDetail?.id === reportId) {
      setSelectedReportDetail(prev => prev ? {
        ...prev,
        status: 'Resolved',
        resolutionDetails,
        timeline: [
          ...prev.timeline,
          {
            id: `t-${Date.now()}`,
            status: 'Resolved',
            timestamp: new Date().toISOString(),
            note
          }
        ]
      } : null);
    }

    fetch(`/api/reports/${reportId}/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(resolutionDetails)
    }).catch(() => {});
  };

  // Admin Update Status
  const handleUpdateReportStatus = (reportId: string, newStatus: any, note?: string, photoUrl?: string) => {
    setReports(prev =>
      prev.map(r => {
        if (r.id === reportId) {
          const updated = {
            ...r,
            status: newStatus,
            updatedAt: new Date().toISOString(),
            timeline: [
              ...r.timeline,
              {
                id: `t-${Date.now()}`,
                status: newStatus,
                timestamp: new Date().toISOString(),
                actor: 'Administrator / Authority Official',
                note: note || `Status updated to ${newStatus}.`
              }
            ]
          };
          if (newStatus === 'Resolved') {
            updated.resolutionDetails = {
              resolvedAt: new Date().toISOString(),
              resolverNote: note || 'Issue resolved and verified with evidence by authority.',
              resolutionPhotoUrl: photoUrl || (r.photos && r.photos[0]) || 'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=1000&q=80',
              communityDisputed: false
            };
          }
          return updated;
        }
        return r;
      })
    );

    if (selectedReportDetail?.id === reportId) {
      setSelectedReportDetail(prev => {
        if (!prev) return null;
        const updated = {
          ...prev,
          status: newStatus,
          updatedAt: new Date().toISOString()
        };
        if (newStatus === 'Resolved') {
          updated.resolutionDetails = {
            resolvedAt: new Date().toISOString(),
            resolverNote: note || 'Issue resolved and verified with evidence by authority.',
            resolutionPhotoUrl: photoUrl || (prev.photos && prev.photos[0]) || 'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=1000&q=80',
            communityDisputed: false
          };
        }
        return updated;
      });
    }

    fetch(`/api/reports/${reportId}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newStatus, note, resolutionPhotoUrl: photoUrl })
    }).catch(() => {});
  };

  // Admin Delete Report
  const handleDeleteReport = async (reportId: string) => {
    setReports(prev => prev.filter(r => r.id !== reportId));
    if (selectedReportDetail?.id === reportId) {
      setSelectedReportDetail(null);
    }
    try {
      await fetch(`/api/reports/${reportId}`, { method: 'DELETE' });
    } catch (err) {
      console.error('Failed to delete report from server:', err);
    }
  };

  // Submit Sensitive / Whistleblower Report Handler
  const handleSubmitSensitiveReport = async (reportData: any) => {
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reportData)
      });
      const newReport = await res.json();
      if (newReport && newReport.id) {
        if (!newReport.isConfidential) {
          setReports(prev => [newReport, ...prev]);
        }
      }
      return newReport;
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
        setActiveTab={setActiveTab}
        language={language}
        setLanguage={setLanguage}
        openReportModal={() => setIsReportModalOpen(true)}
        openAuthModal={() => setIsAuthModalOpen(true)}
        openSupportModal={() => setIsSupportModalOpen(true)}
        user={currentUser}
        isDarkMode={isDarkMode}
        toggleDarkMode={toggleDarkMode}
      />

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
          <AuthorityDirectory
            authorities={authorities}
            language={language}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsDashboard
            stats={stats}
            language={language}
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
            <span className="font-extrabold text-teal-800 font-serif text-sm">FixMyCountry 🇰🇪</span>
            <span>— Citizen Civic Engagement Engine &amp; Public Transparency Registry.</span>
          </div>
          <div className="flex items-center space-x-4 font-semibold text-slate-700">
            <button onClick={() => setIsSupportModalOpen(true)} className="text-amber-700 hover:underline font-bold flex items-center space-x-1">
              <span>Support Us 💛</span>
            </button>
            <span>•</span>
            <button onClick={() => setActiveTab('directory')} className="hover:underline">Authority Directory</button>
            <span>•</span>
            <button onClick={() => setActiveTab('analytics')} className="hover:underline">Civic Analytics</button>
            {isAdmin && (
              <>
                <span>•</span>
                <button onClick={() => setActiveTab('admin')} className="text-teal-700 font-bold hover:underline">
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
