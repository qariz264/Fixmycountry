import React, { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { onAuthStateChanged, signOut, User as FirebaseUser } from 'firebase/auth';
import {
  ADMIN_EMAIL,
  auth,
  isAutomatedCrawler,
  isFirestoreQuotaError,
  isVerifiedFirebaseAdminUser,
  verifyGoogleAdminPopup
} from './firebase';
import { Header } from './components/Header';
import { LandingPage } from './components/LandingPage';

const PublicFeed = lazy(() => import('./components/PublicFeed').then((m) => ({ default: m.PublicFeed })));
const InteractiveMap = lazy(() => import('./components/InteractiveMap').then((m) => ({ default: m.InteractiveMap })));
const AuthorityDirectory = lazy(() => import('./components/AuthorityDirectory').then((m) => ({ default: m.AuthorityDirectory })));
const AnalyticsDashboard = lazy(() => import('./components/AnalyticsDashboard').then((m) => ({ default: m.AnalyticsDashboard })));
const AdminDashboard = lazy(() => import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
const AnonymousPortal = lazy(() => import('./components/AnonymousPortal').then((m) => ({ default: m.AnonymousPortal })));
const ReportIssueModal = lazy(() => import('./components/ReportIssueModal').then((m) => ({ default: m.ReportIssueModal })));
const ReportDetailModal = lazy(() => import('./components/ReportDetailModal').then((m) => ({ default: m.ReportDetailModal })));
const AiAssistantDrawer = lazy(() => import('./components/AiAssistantDrawer').then((m) => ({ default: m.AiAssistantDrawer })));
const AuthModal = lazy(() => import('./components/AuthModal').then((m) => ({ default: m.AuthModal })));
const SupportModal = lazy(() => import('./components/SupportModal').then((m) => ({ default: m.SupportModal })));
const AboutPage = lazy(() => import('./components/AboutPage').then((m) => ({ default: m.AboutPage })));
const TermsPage = lazy(() => import('./components/TermsPage').then((m) => ({ default: m.TermsPage })));
const HowItWorksPage = lazy(() => import('./components/HowItWorksPage').then((m) => ({ default: m.HowItWorksPage })));

import { IssueReport, AuthorityInfo, UserProfile, AnalyticsStats } from './types';
import { INITIAL_REPORTS, INITIAL_AUTHORITIES } from './data/initialData';
import { computeAnalyticsStats } from './utils/analytics';
import {
  ANALYTICS_CACHE_TTL_MS,
  EMPTY_ANALYTICS_STATS,
  CachedAnalyticsSnapshot,
  isAnalyticsCacheFresh,
  isValidAnalyticsStats,
  loadCachedAnalytics,
  markAutoAnalyticsRefreshAttempt,
  saveCachedAnalytics,
  shouldAttemptAutoAnalyticsRefresh
} from './utils/analyticsCache';
import {
  fetchPublicReportsFromFirestore,
  fetchAnalyticsReportsFromFirestore,
  fetchAnalyticsCacheDocFromFirestore,
  saveAnalyticsCacheDocToFirestore,
  fetchMorePublicReportsFromFirestore,
  hasFreshLocalReportsCache,
  hasMorePublicReportsAvailable,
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

import {
  CANONICAL_ORIGIN,
  TAB_TO_PATH,
  ROUTE_SEO_META,
  RouteTabId,
  getTabFromPathname
} from './data/seoRoutes';

function updateMetaTag(selector: string, attribute: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attribute, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export default function App() {
  // Navigation State with clean browser URL synchronization
  const [activeTab, setActiveTab] = useState<string>(() => {
    if (typeof window === 'undefined') return 'landing';
    return getTabFromPathname(window.location.pathname);
  });

  const navigateToTab = useCallback((tab: string) => {
    const normalizedTab = tab === 'home' ? 'landing' : tab;
    setActiveTab(normalizedTab);
    if (typeof window !== 'undefined') {
      const targetPath = TAB_TO_PATH[normalizedTab] || '/';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ tab: normalizedTab }, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setActiveTab(getTabFromPathname(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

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
  const [adminQuotaNotice, setAdminQuotaWarning] = useState<string | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(auth.currentUser);
  const [verifyingAdminGate, setVerifyingAdminGate] = useState(false);
  const [adminGateError, setAdminGateError] = useState<string | null>(null);

  const isFirebaseAdmin = isVerifiedFirebaseAdminUser(firebaseUser);
  const isAdmin =
    currentUser?.email?.toLowerCase() === ADMIN_EMAIL || isFirebaseAdmin;
  const actorId = currentUser?.id || getOrCreateBrowserActorId();

  // Dynamic per-route SEO metadata & canonical www URL sync
  useEffect(() => {
    const resolvedTab = (activeTab === 'home' ? 'landing' : activeTab) as RouteTabId;
    const seo = ROUTE_SEO_META[resolvedTab] || ROUTE_SEO_META.landing;
    const path = TAB_TO_PATH[resolvedTab] || '/';
    const canonicalUrl = `${CANONICAL_ORIGIN}${path}`;
    const resolvedTitle = language === 'sw' ? seo.titleSw : seo.title;

    document.title = resolvedTitle;
    updateMetaTag('meta[name="description"]', 'name', 'description', seo.description);
    updateMetaTag(
      'meta[name="robots"]',
      'name',
      'robots',
      seo.noIndex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large'
    );
    updateMetaTag('meta[property="og:title"]', 'property', 'og:title', resolvedTitle);
    updateMetaTag('meta[property="og:description"]', 'property', 'og:description', seo.description);
    updateMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    updateMetaTag('meta[name="twitter:url"]', 'name', 'twitter:url', canonicalUrl);
    updateMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', resolvedTitle);
    updateMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', seo.description);

    let canonicalEl = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.setAttribute('href', canonicalUrl);
  }, [activeTab, language]);

  const handleLogin = (user: UserProfile) => {
    setCurrentUser(user);
    try {
      localStorage.setItem('fmc_user', JSON.stringify(user));
    } catch {}
    if (user?.email?.toLowerCase() === 'stephenkariuki955@gmail.com') {
      navigateToTab('admin');
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setAdminGateError(null);
    try {
      localStorage.removeItem('fmc_user');
    } catch {}
    signOut(auth).catch(() => {});
  };

  const handleVerifyAdminGate = async () => {
    if (verifyingAdminGate) return;
    setAdminGateError(null);
    setVerifyingAdminGate(true);
    try {
      const verifiedUser = await verifyGoogleAdminPopup();
      setFirebaseUser(verifiedUser);
      if (!currentUser) {
        const adminProfile: UserProfile = {
          id: verifiedUser.uid,
          name: verifiedUser.displayName || 'Stephen Kariuki (Admin)',
          username: 'stephenkariuki',
          email: verifiedUser.email || ADMIN_EMAIL,
          county: 'Nairobi',
          emailVerified: true,
          reputationScore: 500,
          reportsSubmitted: 0,
          reportsResolved: 0,
          commentsMade: 0,
          bookmarkedReportIds: [],
          isGuest: false
        };
        setCurrentUser(adminProfile);
        try {
          localStorage.setItem('fmc_user', JSON.stringify(adminProfile));
        } catch {}
      }
    } catch (err: any) {
      setAdminGateError(
        err?.message || 'Unable to verify Google Admin session. Please try again.'
      );
    } finally {
      setVerifyingAdminGate(false);
    }
  };

  // Data State (cache-first for zero unnecessary visitor Firestore reads)
  const [reports, setReports] = useState<IssueReport[]>(() => {
    const cached = loadReportsSnapshotCache();
    return cached.length > 0 ? cached : INITIAL_REPORTS;
  });
  const [authorities, setAuthorities] = useState<AuthorityInfo[]>(INITIAL_AUTHORITIES);
  const authoritiesRef = useRef<AuthorityInfo[]>(INITIAL_AUTHORITIES);
  useEffect(() => {
    authoritiesRef.current = authorities;
  }, [authorities]);

  const initialAnalyticsRef = useRef<CachedAnalyticsSnapshot | null>(loadCachedAnalytics());
  const [stats, setStats] = useState<AnalyticsStats>(
    () => initialAnalyticsRef.current?.stats || EMPTY_ANALYTICS_STATS
  );
  const [lastStatsUpdatedAt, setLastStatsUpdatedAt] = useState<string | null>(
    () => initialAnalyticsRef.current?.lastUpdated || null
  );
  const [hasMoreReports, setHasMoreReports] = useState<boolean>(false);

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

  const attemptAdminPurge = useCallback((candidateIds: string[]) => {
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
  }, []);

  const pushSnapshotToServerIfAdmin = useCallback(
    async (snapshotStats: AnalyticsStats, updatedIso: string) => {
      const fbUser = auth.currentUser;
      if (
        !fbUser ||
        fbUser.email?.toLowerCase() !== 'stephenkariuki955@gmail.com' ||
        !fbUser.emailVerified
      ) {
        return;
      }
      const token = await fbUser.getIdToken();
      await fetch('/api/admin/refresh-stats', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ stats: snapshotStats, lastUpdated: updatedIso })
      });
    },
    []
  );

  const syncServerReportCache = useCallback((reportId: string) => {
    if (!reportId) return;
    fetch('/api/public-reports/sync-doc', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reportId })
    }).catch(() => {});
  }, []);

  const removeServerReportCache = useCallback(async (reportId: string) => {
    if (!reportId) return;
    const fbUser = auth.currentUser;
    if (!isVerifiedFirebaseAdminUser(fbUser) || !fbUser) return;
    try {
      const token = await fbUser.getIdToken();
      await fetch('/api/public-reports/remove-doc', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ reportId })
      });
    } catch {
      // Non-blocking cache eviction
    }
  }, []);

  // Auth listener & once-per-session authority directory load (0 Firestore reads)
  useEffect(() => {
    let cancelled = false;
    const unsubscribeAuth = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      if (pendingExpiredIdsRef.current.length > 0) {
        attemptAdminPurge(pendingExpiredIdsRef.current);
      }
    });

    fetch('/api/authorities')
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data)) {
          setAuthorities(data);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      unsubscribeAuth();
    };
  }, [attemptAdminPurge]);

  // Route-gated 24-Hour Cached Analytics Loader
  // Crawlers and non-analytics/non-landing routes trigger 0 Firestore analytics reads.
  // Only verified administrators run the 100-doc analytics aggregation and seed publicCache/analytics.
  const analyticsLoadedOnceRef = useRef(false);
  useEffect(() => {
    const needsAnalytics =
      activeTab === 'home' ||
      activeTab === 'landing' ||
      activeTab === 'analytics' ||
      activeTab === 'admin';

    if (!needsAnalytics) return;

    let cancelled = false;
    let dailyTimer: ReturnType<typeof setTimeout> | null = null;
    const isAdminSession = isVerifiedFirebaseAdminUser(firebaseUser);

    if (analyticsLoadedOnceRef.current && !isAdminSession) {
      return;
    }

    const scheduleNextDailyRefresh = (lastUpdatedIso: string | null) => {
      if (!isAdminSession) return;
      if (dailyTimer) {
        clearTimeout(dailyTimer);
        dailyTimer = null;
      }
      const updatedMs = lastUpdatedIso ? Date.parse(lastUpdatedIso) : 0;
      const delayMs =
        Number.isFinite(updatedMs) && updatedMs > 0
          ? Math.max(60_000, updatedMs + ANALYTICS_CACHE_TTL_MS - Date.now())
          : ANALYTICS_CACHE_TTL_MS;

      dailyTimer = setTimeout(() => {
        if (!cancelled && isVerifiedFirebaseAdminUser(auth.currentUser)) {
          void runAdminDailyAnalyticsSync(true);
        }
      }, delayMs);
    };

    const runAdminDailyAnalyticsSync = async (forceCheck = false) => {
      if (!isVerifiedFirebaseAdminUser(auth.currentUser)) return;
      const currentLocal = loadCachedAnalytics();
      if (!forceCheck && isAnalyticsCacheFresh(currentLocal)) {
        scheduleNextDailyRefresh(currentLocal?.lastUpdated || null);
        return;
      }
      if (!forceCheck && !shouldAttemptAutoAnalyticsRefresh(currentLocal)) {
        return;
      }

      markAutoAnalyticsRefreshAttempt();
      try {
        const analyticsReports = await fetchAnalyticsReportsFromFirestore();
        if (cancelled) return;
        const computed = computeAnalyticsStats(analyticsReports, authoritiesRef.current);
        const nowIso = new Date().toISOString();
        const saved = saveCachedAnalytics(computed, nowIso, 'daily-refresh');
        setStats(saved.stats);
        setLastStatsUpdatedAt(saved.lastUpdated);
        setSyncError(null);
        setAdminQuotaWarning(null);
        await saveAnalyticsCacheDocToFirestore(saved.stats, saved.lastUpdated).catch((e) => {
          if (!isFirestoreQuotaError(e)) {
            console.warn('Compact analytics cache write skipped:', e);
          }
        });
        void pushSnapshotToServerIfAdmin(saved.stats, saved.lastUpdated).catch(() => {});
        scheduleNextDailyRefresh(saved.lastUpdated);
      } catch (err) {
        if (isFirestoreQuotaError(err)) {
          setAdminQuotaWarning(
            'Cloud database daily free read quota has been reached (resets at midnight Pacific). Showing locally cached data.'
          );
        }
        if (currentLocal) {
          setStats(currentLocal.stats);
          setLastStatsUpdatedAt(currentLocal.lastUpdated);
        }
      }
    };

    const initAnalyticsFromCache = async () => {
      analyticsLoadedOnceRef.current = true;
      let bestSnapshot = loadCachedAnalytics();

      // 1. Check shared CDN-cached endpoint (/api/public-stats) first (0 client Firestore reads)
      if (!isAnalyticsCacheFresh(bestSnapshot)) {
        try {
          const res = await fetch('/api/public-stats');
          if (res.ok) {
            const serverData = await res.json();
            if (
              serverData?.available &&
              typeof serverData.lastUpdated === 'string' &&
              isValidAnalyticsStats(serverData.stats)
            ) {
              const serverMs = Date.parse(serverData.lastUpdated);
              const localMs = bestSnapshot ? Date.parse(bestSnapshot.lastUpdated) : 0;
              if (!bestSnapshot || (Number.isFinite(serverMs) && serverMs >= localMs)) {
                bestSnapshot = saveCachedAnalytics(
                  serverData.stats,
                  serverData.lastUpdated,
                  'server-cache'
                );
              }
            }
          }
        } catch {
          // Ignore network errors; fall back cleanly
        }
      }

      if (cancelled) return;

      // 2. If server/local cache had nothing yet and this is a human browser, read ONLY the single ~2 KB compact summary doc (1 read unit)
      if (!bestSnapshot && !isAutomatedCrawler()) {
        try {
          const compactDoc = await fetchAnalyticsCacheDocFromFirestore();
          if (!cancelled && compactDoc && isValidAnalyticsStats(compactDoc.stats)) {
            bestSnapshot = saveCachedAnalytics(
              compactDoc.stats,
              compactDoc.lastUpdated,
              'server-cache'
            );
          }
        } catch (err) {
          if (isFirestoreQuotaError(err)) {
            setAdminQuotaWarning(
              'Cloud database daily free read quota has been reached (resets at midnight Pacific). Showing locally cached data.'
            );
          }
        }
      }

      if (cancelled) return;

      if (bestSnapshot) {
        setStats(bestSnapshot.stats);
        setLastStatsUpdatedAt(bestSnapshot.lastUpdated);
      }

      // 3. Only verified admin sessions ever perform the 100-doc collection aggregation
      if (isVerifiedFirebaseAdminUser(auth.currentUser)) {
        if (isAnalyticsCacheFresh(bestSnapshot)) {
          scheduleNextDailyRefresh(bestSnapshot?.lastUpdated || null);
        } else {
          await runAdminDailyAnalyticsSync(false);
        }
      }
    };

    void initAnalyticsFromCache();

    return () => {
      cancelled = true;
      if (dailyTimer) clearTimeout(dailyTimer);
    };
  }, [activeTab, firebaseUser, pushSnapshotToServerIfAdmin]);

  // Lazy shared-cache-first report loader (Feed / Map / Home / Anonymous / Admin)
  const reportsLoadedOnceRef = useRef(false);
  useEffect(() => {
    const needsReports =
      activeTab === 'home' ||
      activeTab === 'landing' ||
      activeTab === 'feed' ||
      activeTab === 'map' ||
      activeTab === 'anonymous' ||
      activeTab === 'admin';

    if (!needsReports || reportsLoadedOnceRef.current) return;

    const cachedReports = loadReportsSnapshotCache();
    if (cachedReports.length > 0 && hasFreshLocalReportsCache(60 * 60 * 1000)) {
      reportsLoadedOnceRef.current = true;
      return;
    }

    reportsLoadedOnceRef.current = true;
    let cancelled = false;

    const loadReports = async () => {
      const applyReports = (freshReports: IssueReport[]) => {
        if (cancelled) return;
        setReports((prev) => {
          const liveIds = new Set(freshReports.map((r) => r.id));
          const olderLoaded = prev.filter((r) => !liveIds.has(r.id) && r.id.startsWith('rep-'));
          const merged = [...freshReports, ...olderLoaded];
          merged.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          return merged;
        });
        saveReportsSnapshotCache(freshReports);
        setSelectedReportDetail((prev) =>
          prev ? freshReports.find((r) => r.id === prev.id) || prev : null
        );
        setSyncError(null);
      };

      // 1. Always try CDN + server-cached /api/public-reports first (0 client Firestore reads)
      let serverQuotaExceeded = false;
      try {
        const res = await fetch('/api/public-reports');
        if (res.ok) {
          const data = await res.json();
          if (data?.available && Array.isArray(data.reports) && data.reports.length > 0) {
            applyReports(data.reports as IssueReport[]);
            setHasMoreReports(data.reports.length >= 20);
            return;
          }
          if (data?.quotaExceeded) {
            serverQuotaExceeded = true;
          }
        }
      } catch {
        // Fall through for human browsers when server cache endpoint is unreachable
      }

      if (cancelled) return;

      if (serverQuotaExceeded) {
        if (cachedReports.length > 0) {
          setReports(cachedReports);
        }
        setAdminQuotaWarning(
          'Cloud database daily free read quota has been reached (resets at midnight Pacific). Showing locally cached data.'
        );
        return;
      }

      // 2. Never trigger direct client Firestore collection scans from search crawlers/bots
      if (isAutomatedCrawler()) {
        return;
      }

      // 3. Human browser fallback when server cache is cold
      try {
        const freshReports = await fetchPublicReportsFromFirestore((expiredIds) => {
          pendingExpiredIdsRef.current = expiredIds;
          attemptAdminPurge(expiredIds);
        });
        applyReports(freshReports);
        setHasMoreReports(hasMorePublicReportsAvailable());
      } catch (err) {
        if (isFirestoreQuotaError(err)) {
          if (cachedReports.length > 0) {
            setReports(cachedReports);
          }
          setAdminQuotaWarning(
            'Cloud database daily free read quota has been reached (resets at midnight Pacific). Showing locally cached data.'
          );
          return;
        }
        console.error('Report load notice:', err);
      }
    };

    void loadReports();

    return () => {
      cancelled = true;
    };
  }, [activeTab, attemptAdminPurge]);

  // Handle Dark Mode Toggle (Forces Light Mode)
  const toggleDarkMode = () => {
    setIsDarkMode(false);
    document.documentElement.classList.remove('dark');
  };

  // Admin-Only Explicit Live Statistics Refresh
  const handleAdminRefreshAnalytics = async (): Promise<void> => {
    if (!isAdmin) {
      throw new Error('Only authorized administrators can request live analytics refreshes.');
    }

    const fbUser = isVerifiedFirebaseAdminUser(auth.currentUser)
      ? auth.currentUser!
      : await verifyGoogleAdminPopup();

    let freshReports: IssueReport[];
    try {
      freshReports = await fetchAnalyticsReportsFromFirestore();
    } catch (err) {
      if (isFirestoreQuotaError(err)) {
        const msg =
          'Cloud database daily free read quota has been reached (resets at midnight Pacific). Showing locally cached data.';
        setAdminQuotaWarning(msg);
        throw new Error(msg);
      }
      throw err;
    }

    const freshStats = computeAnalyticsStats(freshReports, authoritiesRef.current);
    const nowIso = new Date().toISOString();

    await saveAnalyticsCacheDocToFirestore(freshStats, nowIso).catch((err) => {
      if (isFirestoreQuotaError(err)) {
        const msg =
          'Cloud database daily free quota has been reached while saving the analytics cache.';
        setAdminQuotaWarning(msg);
        throw new Error(msg);
      }
      console.warn('Compact analytics cache doc write warning:', err);
    });

    const token = await fbUser.getIdToken();
    const response = await fetch('/api/admin/refresh-stats', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ stats: freshStats, lastUpdated: nowIso })
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData?.error || 'Failed to update shared analytics cache.');
    }

    const payload = await response.json();
    const updatedStats: AnalyticsStats = isValidAnalyticsStats(payload.stats)
      ? payload.stats
      : freshStats;
    const updatedTimestamp: string =
      typeof payload.lastUpdated === 'string' ? payload.lastUpdated : nowIso;

    saveCachedAnalytics(updatedStats, updatedTimestamp, 'admin-refresh', true);
    setStats(updatedStats);
    setLastStatsUpdatedAt(updatedTimestamp);
    setReports(freshReports);
    setHasMoreReports(hasMorePublicReportsAvailable());
    setSyncError(null);
    setAdminQuotaWarning(null);
  };

  const handleLoadMoreReports = async () => {
    try {
      const { reports: olderReports, hasMore } = await fetchMorePublicReportsFromFirestore();
      setHasMoreReports(hasMore);
      if (olderReports.length > 0) {
        setReports((prev) => {
          const existingIds = new Set(prev.map((r) => r.id));
          const additions = olderReports.filter((r) => !existingIds.has(r.id));
          if (additions.length === 0) return prev;
          const next = [...prev, ...additions];
          next.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          return next;
        });
      }
    } catch (err) {
      if (isFirestoreQuotaError(err)) {
        setAdminQuotaWarning(
          'Cloud database daily free read quota has been reached (resets at midnight Pacific).'
        );
        return;
      }
      console.error('Load more reports error:', err);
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
      syncServerReportCache(created.id);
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
      syncServerReportCache(reportId);
    } catch (err) {
      if (isFirestoreQuotaError(err)) {
        setAdminQuotaWarning(
          'Cloud database daily free quota has been reached (resets at midnight Pacific).'
        );
        if (!isAdmin) {
          setSyncError('Unable to submit this update right now. Please try again shortly.');
        }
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
      const nowIso = new Date().toISOString();
      const updatedTimeline = [
        ...(target.timeline || []),
        {
          id: `t-${Date.now()}`,
          status: newStatus,
          timestamp: nowIso,
          actor: 'Administrator / Authority Official',
          note: note || `Status updated to ${newStatus}.`
        }
      ].slice(-50);

      setReports((prev) => {
        const next = prev.map((r) => {
          if (r.id !== reportId) return r;
          const updatedReport: IssueReport = {
            ...r,
            status: newStatus,
            timeline: updatedTimeline,
            updatedAt: nowIso
          };
          if (newStatus === 'Resolved' && photoUrl) {
            updatedReport.resolutionDetails = {
              resolvedAt: nowIso,
              resolverNote: note || 'Issue resolved and verified with AI-checked photo evidence.',
              resolutionPhotoUrl: photoUrl,
              communityDisputed: false,
              aiVerified: true,
              ...(aiVerification?.confidence !== undefined ? { aiConfidence: aiVerification.confidence } : {}),
              ...(aiVerification?.note ? { aiVerificationNote: aiVerification.note } : {})
            };
          }
          return updatedReport;
        });
        saveReportsSnapshotCache(next);
        return next;
      });
      syncServerReportCache(reportId);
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
      setSyncError(null);
      void removeServerReportCache(reportId);
    } catch (err) {
      console.error('Failed to delete report:', err);
      if (isFirestoreQuotaError(err)) {
        const msg = 'Cloud database daily free write/delete quota has been reached. Please try again after quota resets.';
        setAdminQuotaWarning(msg);
        throw new Error(msg);
      }
      const rawMessage = err instanceof Error ? err.message : String(err || '');
      const readableMessage = rawMessage.toLowerCase().includes('permission')
        ? 'Google Admin cloud verification is required to delete reports. Click Verify Google Admin and sign in with stephenkariuki955@gmail.com.'
        : 'Unable to delete this report from the cloud database right now. Please try again.';
      throw new Error(readableMessage);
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
        isAdminOverride={isAdmin}
      />

      {(syncError || (isAdmin && adminQuotaNotice)) && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4 space-y-2">
          {isAdmin && adminQuotaNotice && (
            <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between">
              <span>{adminQuotaNotice}</span>
              <button
                type="button"
                onClick={() => setAdminQuotaWarning(null)}
                className="text-amber-800 font-bold hover:underline ml-4"
              >
                Dismiss
              </button>
            </div>
          )}
          {syncError && (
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
          )}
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
            setActiveTab={navigateToTab}
            toggleAffected={toggleAffected}
            language={language}
          />
        )}

        <Suspense
          fallback={
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center text-xs font-semibold text-slate-500">
              {language === 'sw' ? 'Inapakia ukurasa...' : 'Loading view...'}
            </div>
          }
        >
          {activeTab === 'feed' && (
            <PublicFeed
              reports={reports}
              openReportDetail={(report) => setSelectedReportDetail(report)}
              toggleAffected={toggleAffected}
              bookmarkedIds={bookmarkedIds}
              toggleBookmark={toggleBookmark}
              language={language}
              openReportModal={() => setIsReportModalOpen(true)}
              hasMoreReports={hasMoreReports}
              onLoadMoreReports={handleLoadMoreReports}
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
              lastUpdatedAt={lastStatsUpdatedAt}
              isAdmin={isAdmin}
              onRefreshLiveStats={isAdmin ? handleAdminRefreshAnalytics : undefined}
            />
          )}

          {activeTab === 'admin' && (
            isAdmin ? (
              <AdminDashboard
                reports={reports}
                authorities={authorities}
                openReportDetail={(report) => setSelectedReportDetail(report)}
                onUpdateReportStatus={handleUpdateReportStatus}
                onDeleteReport={handleDeleteReport}
                language={language}
              />
            ) : (
              <div className="max-w-lg mx-auto px-4 py-16">
                <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm space-y-5 text-center">
                  <h1 className="text-xl font-bold font-serif text-slate-900">
                    Administrator Verification Required
                  </h1>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Verify your administrator account ({ADMIN_EMAIL}) with Google or sign in with your administrator credentials to open the moderation console.
                  </p>
                  {adminGateError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs text-left font-medium">
                      {adminGateError}
                    </div>
                  )}
                  <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
                    <button
                      type="button"
                      onClick={handleVerifyAdminGate}
                      disabled={verifyingAdminGate}
                      className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs transition-colors disabled:opacity-50"
                    >
                      {verifyingAdminGate ? 'Verifying...' : 'Verify with Google Admin'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAuthModalOpen(true)}
                      className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition-colors"
                    >
                      Sign In with Password
                    </button>
                  </div>
                  <a
                    href={TAB_TO_PATH.landing}
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                        e.preventDefault();
                        navigateToTab('landing');
                      }
                    }}
                    className="inline-block text-xs font-semibold text-slate-500 hover:text-slate-800 hover:underline"
                  >
                    Return to Home
                  </a>
                </div>
              </div>
            )
          )}

          {activeTab === 'about' && (
            <AboutPage
              language={language}
              onNavigate={navigateToTab}
              openReportModal={() => setIsReportModalOpen(true)}
            />
          )}

          {activeTab === 'how-it-works' && (
            <HowItWorksPage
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
        </Suspense>
      </main>

      {/* Modals & AI Assistant Floating Drawer */}
      <Suspense fallback={null}>
        {isReportModalOpen && (
          <ReportIssueModal
            isOpen={isReportModalOpen}
            onClose={() => setIsReportModalOpen(false)}
            onSubmitReport={handleCreateReport}
            language={language}
            currentUser={currentUser}
          />
        )}

        {selectedReportDetail && (
          <ReportDetailModal
            report={selectedReportDetail}
            onClose={() => setSelectedReportDetail(null)}
            toggleAffected={toggleAffected}
            onAddComment={handleAddComment}
            onResolveReport={handleResolveReport}
            language={language}
          />
        )}

        {isAuthModalOpen && (
          <AuthModal
            isOpen={isAuthModalOpen}
            onClose={() => setIsAuthModalOpen(false)}
            language={language}
            currentUser={currentUser}
            onLogin={handleLogin}
            onLogout={handleLogout}
          />
        )}

        {isSupportModalOpen && (
          <SupportModal
            isOpen={isSupportModalOpen}
            onClose={() => setIsSupportModalOpen(false)}
            language={language}
            userEmail={currentUser?.email}
            userName={currentUser?.name}
          />
        )}

        <AiAssistantDrawer language={language} />
      </Suspense>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10">
            {/* Brand & Mission */}
            <div className="lg:col-span-5 space-y-3">
              <a
                href={TAB_TO_PATH.landing}
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                    e.preventDefault();
                    navigateToTab('landing');
                  }
                }}
                className="inline-block font-extrabold text-teal-800 font-serif text-lg tracking-tight hover:opacity-90 transition-opacity"
              >
                FixMyCountry
              </a>
              <p className="text-xs text-slate-600 leading-relaxed max-w-sm">
                {language === 'sw'
                  ? 'Jukwaa huru la wananchi la kuripoti kero za miundombinu, kuunganisha na mamlaka husika, na kufuatilia utatuzi kwa uwazi katika kaunti zote 47.'
                  : 'Independent citizen civic engagement platform connecting Kenyans with responsible county and national authorities across all 47 counties.'}
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setIsSupportModalOpen(true)}
                  className="inline-flex items-center px-3.5 py-2 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 font-semibold text-xs transition-colors whitespace-nowrap"
                >
                  {language === 'sw' ? 'Changia Kuendesha Mfumo' : 'Support the Platform'}
                </button>
              </div>
            </div>

            {/* Platform Navigation */}
            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-xs font-bold text-slate-900">
                {language === 'sw' ? 'Jukwaa' : 'Platform'}
              </h3>
              <ul className="space-y-2.5 text-xs text-slate-600">
                <li>
                  <a
                    href={TAB_TO_PATH.feed}
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                        e.preventDefault();
                        navigateToTab('feed');
                      }
                    }}
                    className="hover:text-teal-700 hover:underline transition-colors whitespace-nowrap"
                  >
                    {language === 'sw' ? 'Ripoti za Umma' : 'Public Feed'}
                  </a>
                </li>
                <li>
                  <a
                    href={TAB_TO_PATH.map}
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                        e.preventDefault();
                        navigateToTab('map');
                      }
                    }}
                    className="hover:text-teal-700 hover:underline transition-colors whitespace-nowrap"
                  >
                    {language === 'sw' ? 'Ramani ya Kero' : 'Interactive Map'}
                  </a>
                </li>
                <li>
                  <a
                    href={TAB_TO_PATH.directory}
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                        e.preventDefault();
                        navigateToTab('directory');
                      }
                    }}
                    className="hover:text-teal-700 hover:underline transition-colors whitespace-nowrap"
                  >
                    {language === 'sw' ? 'Orodha ya Mamlaka' : 'Authority Directory'}
                  </a>
                </li>
                <li>
                  <a
                    href={TAB_TO_PATH.analytics}
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                        e.preventDefault();
                        navigateToTab('analytics');
                      }
                    }}
                    className="hover:text-teal-700 hover:underline transition-colors whitespace-nowrap"
                  >
                    {language === 'sw' ? 'Takwimu za Kitaifa' : 'Civic Analytics'}
                  </a>
                </li>
              </ul>
            </div>

            {/* Guide & Legal */}
            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-xs font-bold text-slate-900">
                {language === 'sw' ? 'Mwongozo na Usalama' : 'Guide & Privacy'}
              </h3>
              <ul className="space-y-2.5 text-xs text-slate-600">
                <li>
                  <a
                    href={TAB_TO_PATH['how-it-works']}
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                        e.preventDefault();
                        navigateToTab('how-it-works');
                      }
                    }}
                    className="hover:text-teal-700 hover:underline transition-colors whitespace-nowrap"
                  >
                    {language === 'sw' ? 'Jinsi Inavyofanya Kazi' : 'How It Works'}
                  </a>
                </li>
                <li>
                  <a
                    href={TAB_TO_PATH.anonymous}
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                        e.preventDefault();
                        navigateToTab('anonymous');
                      }
                    }}
                    className="hover:text-teal-700 hover:underline transition-colors whitespace-nowrap"
                  >
                    {language === 'sw' ? 'Lango la Ripoti za Siri' : 'Confidential Reporting'}
                  </a>
                </li>
                <li>
                  <a
                    href={TAB_TO_PATH.about}
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                        e.preventDefault();
                        navigateToTab('about');
                      }
                    }}
                    className="hover:text-teal-700 hover:underline transition-colors whitespace-nowrap"
                  >
                    {language === 'sw' ? 'Kuhusu Sisi' : 'About Us'}
                  </a>
                </li>
                <li>
                  <a
                    href={TAB_TO_PATH.terms}
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                        e.preventDefault();
                        navigateToTab('terms');
                      }
                    }}
                    className="hover:text-teal-700 hover:underline transition-colors whitespace-nowrap"
                  >
                    {language === 'sw' ? 'Masharti na Vigezo' : 'Terms & Conditions'}
                  </a>
                </li>
              </ul>
            </div>

            {/* Take Action */}
            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-xs font-bold text-slate-900">
                {language === 'sw' ? 'Shiriki' : 'Take Action'}
              </h3>
              <ul className="space-y-2.5 text-xs text-slate-600">
                <li>
                  <button
                    type="button"
                    onClick={() => setIsReportModalOpen(true)}
                    className="font-semibold text-teal-700 hover:underline transition-colors whitespace-nowrap"
                  >
                    {language === 'sw' ? 'Ripoti Tatizo' : 'Report an Issue'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setIsSupportModalOpen(true)}
                    className="hover:text-teal-700 hover:underline transition-colors whitespace-nowrap"
                  >
                    {language === 'sw' ? 'Tusaidie' : 'Support Us'}
                  </button>
                </li>
                {isAdmin && (
                  <li>
                    <a
                      href={TAB_TO_PATH.admin}
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                          e.preventDefault();
                          navigateToTab('admin');
                        }
                      }}
                      className="text-teal-700 font-semibold hover:underline transition-colors whitespace-nowrap"
                    >
                      Admin Moderation
                    </a>
                  </li>
                )}
              </ul>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <span>
              © {new Date().getFullYear()} FixMyCountry Kenya.{' '}
              {language === 'sw'
                ? 'Daftari la Uwazi wa Kiraia.'
                : 'Public Civic Transparency Registry.'}
            </span>
            <div className="flex items-center gap-2">
              <span>{language === 'sw' ? 'Kaunti 47' : '47 Counties'}</span>
              <span aria-hidden="true">·</span>
              <span>English &amp; Kiswahili</span>
              <span aria-hidden="true">·</span>
              <span>{language === 'sw' ? 'Faragha Kwanza' : 'Privacy-First'}</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
