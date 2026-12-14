import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getDocsFromCache,
  limit,
  onSnapshot,
  query,
  QueryDocumentSnapshot,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where
} from 'firebase/firestore';
import { db, handleFirestoreError, isFirestoreQuotaError, OperationType } from '../firebase';
import {
  AiAnalysisResult,
  AnalyticsStats,
  AuthorityInfo,
  CommentEntry,
  ComplaintStatus,
  IssueReport,
  LocationData,
  ResolutionDetails,
  SensitivityLevel,
  TimelineEntry,
  UrgencyLevel,
  UserProfile
} from '../types';
import { filterActiveReports, getAuthorityForCategory, isResolvedReportExpired } from './authorityMatcher';
import { resolveKenyanCoordinates } from '../data/kenyanLocations';
import {
  compressSinglePhotoForFirestore,
  DEFAULT_REPORT_PHOTO_FALLBACK,
  isShareableMediaUrl,
  normalizeDisplayMediaUrl,
  sanitizePhotosForFirestore
} from './imageUtils';

const SENSITIVE_NON_PUBLIC_CATEGORIES = [
  'Sexual Assault & GBV',
  'Child Abuse & Protection',
  'Domestic Violence',
  'Human Trafficking',
  'Police Brutality & Extortion'
];

const CORRUPTION_CATEGORIES = [
  'Corruption & Graft',
  'Bribery & Kickbacks',
  'Procurement Fraud',
  'Land Grabbing'
];

const DEFAULT_REPORT_PHOTO = DEFAULT_REPORT_PHOTO_FALLBACK;

function toIsoString(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function clampStr(val: unknown, max: number, fallback = ''): string {
  const s = typeof val === 'string' ? val : fallback;
  return s.slice(0, max);
}

function sanitizeUrgency(val: unknown): UrgencyLevel {
  if (val === 'Low' || val === 'Medium' || val === 'High' || val === 'Critical') {
    return val;
  }
  return 'High';
}

function sanitizeLocation(loc: Partial<LocationData> | undefined, seedId?: string): LocationData {
  const county = clampStr(loc?.county, 100, 'Nairobi') || 'Nairobi';
  const constituency = clampStr(loc?.constituency, 120, '');
  const ward = clampStr(loc?.ward, 120, '');
  const town = clampStr(loc?.town, 150, 'General') || 'General';
  const address = clampStr(loc?.address, 300, '');

  const resolved = resolveKenyanCoordinates(
    {
      latitude: loc?.latitude,
      longitude: loc?.longitude,
      county,
      constituency,
      ward,
      town,
      address
    },
    seedId
  );

  return {
    latitude: resolved.latitude,
    longitude: resolved.longitude,
    county,
    constituency,
    ward,
    town,
    address
  };
}

function sanitizeAuthority(authObj: AuthorityInfo): AuthorityInfo {
  const level: AuthorityInfo['level'] =
    authObj.level === 'County' || authObj.level === 'National' || authObj.level === 'Utility'
      ? authObj.level
      : 'National';
  const clean: AuthorityInfo = {
    id: clampStr(authObj.id, 100, 'auth-nat-01') || 'auth-nat-01',
    name: clampStr(authObj.name, 200, 'Responsible Authority') || 'Responsible Authority',
    department: clampStr(authObj.department, 250, 'Public Services'),
    level,
    email: clampStr(authObj.email, 200, 'info@fixmycountry.go.ke'),
    phone: clampStr(authObj.phone, 100, '+254 20 000 0000')
  };
  if (typeof authObj.county === 'string' && authObj.county.trim()) {
    clean.county = clampStr(authObj.county, 100);
  }
  if (typeof authObj.website === 'string' && authObj.website.trim()) {
    clean.website = clampStr(authObj.website, 300);
  }
  if (typeof authObj.address === 'string' && authObj.address.trim()) {
    clean.address = clampStr(authObj.address, 300);
  }
  if (typeof authObj.responseRatePercent === 'number' && Number.isFinite(authObj.responseRatePercent)) {
    clean.responseRatePercent = authObj.responseRatePercent;
  }
  if (typeof authObj.avgResolutionDays === 'number' && Number.isFinite(authObj.avgResolutionDays)) {
    clean.avgResolutionDays = authObj.avgResolutionDays;
  }
  if (typeof authObj.verified === 'boolean') {
    clean.verified = authObj.verified;
  }
  return clean;
}

function sanitizeReporter(
  reporter: IssueReport['reporter'] | undefined,
  redact: boolean
): IssueReport['reporter'] {
  if (redact || reporter?.isAnonymous) {
    return {
      id: 'anon-whistleblower',
      name: redact ? 'Anonymous Whistleblower' : clampStr(reporter?.name, 150, 'Anonymous Citizen') || 'Anonymous Citizen',
      username: redact ? 'whistleblower_anon' : 'anonymous',
      isAnonymous: true,
      avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80'
    };
  }
  const clean: IssueReport['reporter'] = {
    id: clampStr(reporter?.id, 128, `citizen-${Date.now()}`) || `citizen-${Date.now()}`,
    name: clampStr(reporter?.name, 150, 'Citizen Reporter') || 'Citizen Reporter',
    username: clampStr(reporter?.username, 100, 'citizen') || 'citizen',
    isAnonymous: false
  };
  if (typeof reporter?.avatarUrl === 'string' && reporter.avatarUrl.trim() && reporter.avatarUrl.length <= 500) {
    clean.avatarUrl = reporter.avatarUrl.trim();
  }
  return clean;
}

function sanitizeAiAnalysis(
  ai: Partial<AiAnalysisResult> | undefined,
  category: string,
  urgency: UrgencyLevel,
  town: string,
  isConfidential: boolean
): AiAnalysisResult {
  const clean: AiAnalysisResult = {
    confidenceScore: typeof ai?.confidenceScore === 'number' && Number.isFinite(ai.confidenceScore) ? ai.confidenceScore : 0.95,
    detectedIssue: clampStr(ai?.detectedIssue, 300, `${category} reported in ${town}`) || `${category} issue`,
    severityRating: typeof ai?.severityRating === 'number' && Number.isFinite(ai.severityRating) ? ai.severityRating : isConfidential ? 10 : 7,
    urgencyRecommended: sanitizeUrgency(ai?.urgencyRecommended || urgency),
    isDuplicateNearby: Boolean(ai?.isDuplicateNearby),
    moderationPassed: ai?.moderationPassed !== false,
    detectedObjects: Array.isArray(ai?.detectedObjects)
      ? ai.detectedObjects.filter((x): x is string => typeof x === 'string').slice(0, 20)
      : [category],
    suggestedCategory: (clampStr(ai?.suggestedCategory, 100, category) || category) as IssueReport['category'],
    summary: clampStr(
      ai?.summary,
      1000,
      isConfidential
        ? 'Sensitive confidential report encrypted and dispatched directly to specialized protection desks.'
        : 'Civic issue verified for public transparency and statutory authority routing.'
    )
  };
  if (typeof ai?.duplicateRefNumber === 'string' && ai.duplicateRefNumber.trim()) {
    clean.duplicateRefNumber = clampStr(ai.duplicateRefNumber, 64);
  }
  return clean;
}

function mapDocToIssueReport(raw: Record<string, any>, docId: string): IssueReport {
  const createdAt = toIsoString(raw.createdAt);
  const updatedAt = toIsoString(raw.updatedAt);
  const location = sanitizeLocation(raw.location, raw.id || docId);
  const category = raw.category || 'Other';

  const isCorruption =
    raw.sensitivityLevel === 'Corruption_PublicWhistleblower' ||
    CORRUPTION_CATEGORIES.includes(category);

  const reporter = isCorruption || raw.reporter?.isAnonymous
    ? {
        id: 'anon-whistleblower',
        name: raw.reporter?.name || 'Anonymous Whistleblower',
        username: raw.reporter?.username || 'whistleblower_anon',
        isAnonymous: true,
        avatarUrl: raw.reporter?.avatarUrl
      }
    : raw.reporter || {
        id: 'citizen',
        name: 'Citizen Reporter',
        username: 'citizen',
        isAnonymous: false
      };

  const matchedAuthority =
    raw.authority && raw.authority.name && raw.authority.id
      ? raw.authority
      : getAuthorityForCategory(category, location.county, {
          title: raw.title,
          description: raw.description,
          locationText: `${location.town} ${location.address} ${location.ward} ${location.constituency}`
        });

  const mappedPhotos = Array.isArray(raw.photos)
    ? raw.photos
        .filter((p): p is string => typeof p === 'string' && isShareableMediaUrl(p))
        .map((p) => normalizeDisplayMediaUrl(p))
    : [];

  const mappedResolutionDetails = raw.resolutionDetails
    ? {
        ...raw.resolutionDetails,
        resolutionPhotoUrl: normalizeDisplayMediaUrl(raw.resolutionDetails.resolutionPhotoUrl)
      }
    : undefined;

  const refNum = raw.referenceNumber || docId;
  const description = raw.description || '';
  const defaultEn = `OFFICIAL CIVIC COMPLAINT\nRef: ${refNum}\nAuthority: ${matchedAuthority.name}\nCategory: ${category}\nLocation: ${location.town}, ${location.county}\nDescription: ${description}`;
  const defaultSw = `LALAMIKO RASMI LA URAIA\nKumb: ${refNum}\nMamlaka: ${matchedAuthority.name}\nAina: ${category}\nMahali: ${location.town}, ${location.county}\nMaelezo: ${description}`;

  return {
    id: raw.id || docId,
    referenceNumber: refNum,
    title: raw.title || `${category} Issue`,
    description,
    category,
    urgency: sanitizeUrgency(raw.urgency),
    status: raw.status || 'Reported',
    photos: mappedPhotos.length > 0 ? mappedPhotos : [DEFAULT_REPORT_PHOTO],
    videoUrl: raw.videoUrl,
    location,
    createdAt,
    updatedAt,
    reporter,
    affectedCount: typeof raw.affectedCount === 'number' ? raw.affectedCount : 1,
    affectedUserIds: Array.isArray(raw.affectedUserIds) ? raw.affectedUserIds : [],
    views: typeof raw.views === 'number' ? raw.views : 1,
    authority: matchedAuthority,
    complaintTextEn: raw.complaintTextEn || defaultEn,
    complaintTextSw: raw.complaintTextSw || defaultSw,
    aiAnalysis: raw.aiAnalysis || sanitizeAiAnalysis(undefined, category, sanitizeUrgency(raw.urgency), location.town, false),
    timeline: Array.isArray(raw.timeline) ? raw.timeline : [],
    comments: Array.isArray(raw.comments) ? raw.comments : [],
    resolutionDetails: mappedResolutionDetails,
    isFlaggedSpam: raw.isFlaggedSpam,
    sensitivityLevel: raw.sensitivityLevel,
    isConfidential: Boolean(raw.isConfidential),
    confidentialTrackingCode: raw.confidentialTrackingCode,
    targetProtectionAgencies: raw.targetProtectionAgencies
  };
}

const DIAGNOSTIC_TEST_IDS = new Set<string>([
  'rep-1796507824232-etof',
  'rep-1796545153848-noyc',
  'rep-1796545706441-1bw3'
]);

export function isDiagnosticTestReport(docId: string): boolean {
  return (
    DIAGNOSTIC_TEST_IDS.has(docId) ||
    /^rep-(d|diag)-/i.test(docId)
  );
}

const REPORTS_SNAPSHOT_CACHE_KEY = 'fmc_cached_reports_v1';
const REPORTS_SNAPSHOT_META_KEY = 'fmc_cached_reports_meta_v1';

export function saveReportsSnapshotCache(reports: IssueReport[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const trimmed = reports.slice(0, 30);
    window.localStorage.setItem(REPORTS_SNAPSHOT_CACHE_KEY, JSON.stringify(trimmed));
    window.localStorage.setItem(REPORTS_SNAPSHOT_META_KEY, String(Date.now()));
  } catch {
    try {
      window.localStorage.setItem(REPORTS_SNAPSHOT_CACHE_KEY, JSON.stringify(reports.slice(0, 10)));
      window.localStorage.setItem(REPORTS_SNAPSHOT_META_KEY, String(Date.now()));
    } catch {
      try {
        window.localStorage.setItem(REPORTS_SNAPSHOT_CACHE_KEY, JSON.stringify(reports.slice(0, 4)));
        window.localStorage.setItem(REPORTS_SNAPSHOT_META_KEY, String(Date.now()));
      } catch {
        // Ignore storage quota limitations
      }
    }
  }
}

export function hasFreshLocalReportsCache(maxAgeMs = 60 * 60 * 1000): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    const rawMeta = window.localStorage.getItem(REPORTS_SNAPSHOT_META_KEY);
    if (!rawMeta) return false;
    const savedAt = Number(rawMeta);
    if (!Number.isFinite(savedAt) || Date.now() - savedAt >= maxAgeMs) {
      return false;
    }
    const raw = window.localStorage.getItem(REPORTS_SNAPSHOT_CACHE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0;
  } catch {
    return false;
  }
}

export function loadReportsSnapshotCache(): IssueReport[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(REPORTS_SNAPSHOT_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const active = filterActiveReports(
      parsed.filter((item): item is IssueReport => Boolean(item && typeof item.id === 'string' && !isDiagnosticTestReport(item.id)))
    ) as IssueReport[];
    active.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return active;
  } catch {
    return [];
  }
}

const PUBLIC_FEED_PAGE_SIZE = 20;
const ANALYTICS_FETCH_LIMIT = 100;

let sharedUnsubscribe: (() => void) | null = null;
let pendingUnsubscribeTimer: ReturnType<typeof setTimeout> | null = null;
let lastPublicSnapshotReports: IssueReport[] | null = null;
let lastVisibleReportDoc: QueryDocumentSnapshot | null = null;
let hasMorePublicDocs = false;
let inFlightPublicFetch: Promise<IssueReport[]> | null = null;
let inFlightAnalyticsFetch: Promise<IssueReport[]> | null = null;

const activeListeners = new Set<{
  onReports: (reports: IssueReport[]) => void;
  onError?: (err: Error) => void;
  onExpiredResolvedFound?: (expiredIds: string[]) => void;
}>();

export function hasMorePublicReportsAvailable(): boolean {
  return hasMorePublicDocs;
}

/**
 * Legacy deduplicated subscription helper retained for compatibility;
 * App.tsx uses cache-first one-time reads to avoid continuous onSnapshot quota consumption.
 */
export function subscribeToPublicReports(
  onReports: (reports: IssueReport[]) => void,
  onError?: (err: Error) => void,
  onExpiredResolvedFound?: (expiredIds: string[]) => void
): () => void {
  const reportsPath = 'reports';
  const entry = { onReports, onError, onExpiredResolvedFound };
  activeListeners.add(entry);

  if (pendingUnsubscribeTimer) {
    clearTimeout(pendingUnsubscribeTimer);
    pendingUnsubscribeTimer = null;
  }

  if (lastPublicSnapshotReports) {
    onReports(lastPublicSnapshotReports);
  }

  if (!sharedUnsubscribe) {
    const q = query(
      collection(db, reportsPath),
      where('isConfidential', '==', false),
      limit(PUBLIC_FEED_PAGE_SIZE)
    );

    sharedUnsubscribe = onSnapshot(
      q,
      (snapshot) => {
        lastVisibleReportDoc = snapshot.docs[snapshot.docs.length - 1] || null;
        hasMorePublicDocs = snapshot.docs.length >= PUBLIC_FEED_PAGE_SIZE;

        const loaded = snapshot.docs
          .filter((d) => !isDiagnosticTestReport(d.id))
          .map((d) => mapDocToIssueReport(d.data(), d.id));
        const now = Date.now();
        const expiredIds = loaded
          .filter((r) => isResolvedReportExpired(r, now))
          .map((r) => r.id);
        if (expiredIds.length > 0) {
          activeListeners.forEach((l) => l.onExpiredResolvedFound?.(expiredIds));
        }
        const active = filterActiveReports(loaded) as IssueReport[];
        active.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        lastPublicSnapshotReports = active;
        saveReportsSnapshotCache(active);
        activeListeners.forEach((l) => l.onReports(active));
      },
      (error) => {
        if (sharedUnsubscribe) {
          try {
            sharedUnsubscribe();
          } catch {}
          sharedUnsubscribe = null;
        }

        if (isFirestoreQuotaError(error)) {
          const errObj = error instanceof Error ? error : new Error(String(error));
          activeListeners.forEach((l) => l.onError?.(errObj));
          return;
        }
        try {
          handleFirestoreError(error, OperationType.LIST, reportsPath);
        } catch (wrapped) {
          if (wrapped instanceof Error) {
            activeListeners.forEach((l) => l.onError?.(wrapped));
          }
        }
      }
    );
  }

  return () => {
    activeListeners.delete(entry);
    if (activeListeners.size === 0 && sharedUnsubscribe) {
      pendingUnsubscribeTimer = setTimeout(() => {
        pendingUnsubscribeTimer = null;
        if (activeListeners.size === 0 && sharedUnsubscribe) {
          sharedUnsubscribe();
          sharedUnsubscribe = null;
        }
      }, 250);
    }
  };
}

export async function fetchPublicReportsFromFirestore(
  onExpiredResolvedFound?: (expiredIds: string[]) => void
): Promise<IssueReport[]> {
  if (inFlightPublicFetch) {
    return inFlightPublicFetch;
  }

  const reportsPath = 'reports';
  const q = query(
    collection(db, reportsPath),
    where('isConfidential', '==', false),
    limit(PUBLIC_FEED_PAGE_SIZE)
  );

  inFlightPublicFetch = (async () => {
    try {
      const snapshot = await getDocs(q);
      lastVisibleReportDoc = snapshot.docs[snapshot.docs.length - 1] || null;
      hasMorePublicDocs = snapshot.docs.length >= PUBLIC_FEED_PAGE_SIZE;

      const loaded = snapshot.docs
        .filter((d) => !isDiagnosticTestReport(d.id))
        .map((d) => mapDocToIssueReport(d.data(), d.id));
      const now = Date.now();
      const expiredIds = loaded
        .filter((r) => isResolvedReportExpired(r, now))
        .map((r) => r.id);
      if (expiredIds.length > 0) {
        onExpiredResolvedFound?.(expiredIds);
      }
      const active = filterActiveReports(loaded) as IssueReport[];
      active.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      lastPublicSnapshotReports = active;
      saveReportsSnapshotCache(active);
      return active;
    } catch (error) {
      if (isFirestoreQuotaError(error)) {
        try {
          const cachedSnap = await getDocsFromCache(q);
          if (!cachedSnap.empty) {
            const loaded = cachedSnap.docs
              .filter((d) => !isDiagnosticTestReport(d.id))
              .map((d) => mapDocToIssueReport(d.data(), d.id));
            const active = filterActiveReports(loaded) as IssueReport[];
            active.sort(
              (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            );
            saveReportsSnapshotCache(active);
            return active;
          }
        } catch {
          // Fall through to local snapshot cache
        }
        const snapshotCached = loadReportsSnapshotCache();
        if (snapshotCached.length > 0) {
          return snapshotCached;
        }
        throw error instanceof Error ? error : new Error(String(error));
      }
      handleFirestoreError(error, OperationType.LIST, reportsPath);
    } finally {
      inFlightPublicFetch = null;
    }
  })();

  return inFlightPublicFetch;
}

/**
 * Bounded one-time Firestore query reserved strictly for the 24h analytics refresh
 * or an explicit administrator live refresh (never uses real-time listeners).
 */
export async function fetchAnalyticsReportsFromFirestore(): Promise<IssueReport[]> {
  if (inFlightAnalyticsFetch) {
    return inFlightAnalyticsFetch;
  }

  const reportsPath = 'reports';
  const q = query(
    collection(db, reportsPath),
    where('isConfidential', '==', false),
    limit(ANALYTICS_FETCH_LIMIT)
  );

  inFlightAnalyticsFetch = (async () => {
    try {
      const snapshot = await getDocs(q);
      const loaded = snapshot.docs
        .filter((d) => !isDiagnosticTestReport(d.id))
        .map((d) => mapDocToIssueReport(d.data(), d.id));
      const active = filterActiveReports(loaded) as IssueReport[];
      active.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      saveReportsSnapshotCache(active);
      return active;
    } catch (error) {
      if (isFirestoreQuotaError(error)) {
        throw error instanceof Error ? error : new Error(String(error));
      }
      handleFirestoreError(error, OperationType.LIST, reportsPath);
    } finally {
      inFlightAnalyticsFetch = null;
    }
  })();

  return inFlightAnalyticsFetch;
}

/**
 * Reads only the single ~2 KB precomputed publicCache/analytics summary document (1 read unit).
 */
export async function fetchAnalyticsCacheDocFromFirestore(): Promise<{
  stats: AnalyticsStats;
  lastUpdated: string;
} | null> {
  const docPath = 'publicCache/analytics';
  try {
    const snap = await getDoc(doc(db, 'publicCache', 'analytics'));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, any>;
    const lastUpdated =
      typeof raw.lastUpdated === 'string' && Number.isFinite(Date.parse(raw.lastUpdated))
        ? raw.lastUpdated
        : toIsoString(raw.updatedAt);

    const stats: AnalyticsStats = {
      totalReports: Math.max(0, Math.round(Number(raw.totalReports ?? 0) || 0)),
      reportsSent: Math.max(0, Math.round(Number(raw.reportsSent ?? 0) || 0)),
      reportsResolved: Math.max(0, Math.round(Number(raw.reportsResolved ?? 0) || 0)),
      countiesCovered: Math.max(0, Math.round(Number(raw.countiesCovered ?? 0) || 0)),
      activeUsers: Math.max(0, Math.round(Number(raw.activeUsers ?? 0) || 0)),
      avgResolutionDays: Math.max(0, Number(raw.avgResolutionDays ?? 0) || 0),
      resolutionRatePercent: Math.max(0, Number(raw.resolutionRatePercent ?? 0) || 0),
      topCounties: Array.isArray(raw.topCounties) ? raw.topCounties : [],
      categoryBreakdown: Array.isArray(raw.categoryBreakdown) ? raw.categoryBreakdown : [],
      authorityRankings: Array.isArray(raw.authorityRankings) ? raw.authorityRankings : []
    };

    return { stats, lastUpdated };
  } catch (error: any) {
    const code = typeof error?.code === 'string' ? error.code : '';
    // Under `resource != null` rule, a non-existent publicCache/analytics returns permission-denied or not-found.
    if (code === 'permission-denied' || code === 'not-found') {
      return null;
    }
    if (isFirestoreQuotaError(error)) {
      throw error instanceof Error ? error : new Error(String(error));
    }
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

/**
 * Admin-only: persists the compact precomputed analytics summary (~2 KB) to publicCache/analytics
 * so future server/visitor reads consume at most 1 read unit instead of scanning 100 full report docs.
 */
export async function saveAnalyticsCacheDocToFirestore(
  stats: AnalyticsStats,
  lastUpdated = new Date().toISOString()
): Promise<void> {
  const docPath = 'publicCache/analytics';
  const cleanUpdatedIso = Number.isFinite(Date.parse(lastUpdated))
    ? new Date(lastUpdated).toISOString().slice(0, 64)
    : new Date().toISOString();

  const payload = {
    id: 'analytics',
    lastUpdated: cleanUpdatedIso,
    updatedAt: serverTimestamp(),
    totalReports: Math.max(0, Math.round(Number(stats.totalReports) || 0)),
    reportsSent: Math.max(0, Math.round(Number(stats.reportsSent) || 0)),
    reportsResolved: Math.max(0, Math.round(Number(stats.reportsResolved) || 0)),
    countiesCovered: Math.max(0, Math.round(Number(stats.countiesCovered) || 0)),
    activeUsers: Math.max(0, Math.round(Number(stats.activeUsers) || 0)),
    avgResolutionDays: Math.max(0, Number(stats.avgResolutionDays) || 0),
    resolutionRatePercent: Math.max(0, Number(stats.resolutionRatePercent) || 0),
    topCounties: Array.isArray(stats.topCounties)
      ? stats.topCounties.slice(0, 47).map((item) => ({
          county: clampStr(item?.county, 100, 'Unknown'),
          count: Math.max(0, Math.round(Number(item?.count) || 0))
        }))
      : [],
    categoryBreakdown: Array.isArray(stats.categoryBreakdown)
      ? stats.categoryBreakdown.slice(0, 50).map((item) => ({
          category: clampStr(item?.category, 100, 'Other'),
          count: Math.max(0, Math.round(Number(item?.count) || 0))
        }))
      : [],
    authorityRankings: Array.isArray(stats.authorityRankings)
      ? stats.authorityRankings.slice(0, 100).map((item) => ({
          name: clampStr(item?.name, 200, 'Authority'),
          responseRate: Math.max(0, Number(item?.responseRate) || 0),
          avgDays: Math.max(0, Number(item?.avgDays) || 0),
          totalHandled: Math.max(0, Math.round(Number(item?.totalHandled) || 0))
        }))
      : []
  };

  try {
    await setDoc(doc(db, 'publicCache', 'analytics'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function fetchMorePublicReportsFromFirestore(): Promise<{
  reports: IssueReport[];
  hasMore: boolean;
}> {
  if (!lastVisibleReportDoc) {
    hasMorePublicDocs = false;
    return { reports: [], hasMore: false };
  }
  const reportsPath = 'reports';
  const q = query(
    collection(db, reportsPath),
    where('isConfidential', '==', false),
    startAfter(lastVisibleReportDoc),
    limit(PUBLIC_FEED_PAGE_SIZE)
  );
  try {
    const snapshot = await getDocs(q);
    lastVisibleReportDoc = snapshot.docs[snapshot.docs.length - 1] || lastVisibleReportDoc;
    hasMorePublicDocs = snapshot.docs.length >= PUBLIC_FEED_PAGE_SIZE;

    const loaded = snapshot.docs
      .filter((d) => !isDiagnosticTestReport(d.id))
      .map((d) => mapDocToIssueReport(d.data(), d.id));
    const active = filterActiveReports(loaded) as IssueReport[];
    return { reports: active, hasMore: hasMorePublicDocs };
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      throw error instanceof Error ? error : new Error(String(error));
    }
    handleFirestoreError(error, OperationType.LIST, reportsPath);
  }
}

export async function purgeExpiredResolvedReportsInFirestore(reportIds: string[]): Promise<string[]> {
  const deleted: string[] = [];
  for (const id of reportIds) {
    if (!id) continue;
    try {
      await deleteDoc(doc(db, 'reports', id));
      deleted.push(id);
    } catch {
      // Only authenticated admin can delete from Firestore; non-admin sessions skip cleanly.
    }
  }
  return deleted;
}

/**
 * Create a new public or confidential report in Firestore so it is immediately
 * persisted and visible everywhere.
 */
export async function createReportInFirestore(
  reportData: Partial<IssueReport>,
  currentUser?: UserProfile | null
): Promise<IssueReport> {
  const nowIso = new Date().toISOString();
  const suffix = Math.random().toString(36).slice(2, 6);
  const reportId = `rep-${Date.now()}-${suffix}`;
  const location = sanitizeLocation(reportData.location, reportId);
  const countyCode = location.county.substring(0, 3).toUpperCase().replace(/[^A-Z]/g, 'K') || 'KEN';
  const refNum = `FMC-${new Date().getFullYear()}-${countyCode}-${Math.floor(1000 + Math.random() * 9000)}`;
  const trackingCode = `CONF-${Math.floor(100000 + Math.random() * 900000)}`;

  const category = (reportData.category || 'Other') as IssueReport['category'];
  const isSensitiveConfidential =
    SENSITIVE_NON_PUBLIC_CATEGORIES.includes(category) ||
    reportData.sensitivityLevel === 'Confidential_NonPublic';
  const isCorruptionWhistleblower =
    !isSensitiveConfidential &&
    (CORRUPTION_CATEGORIES.includes(category) ||
      reportData.sensitivityLevel === 'Corruption_PublicWhistleblower');

  const sensitivityLevel: SensitivityLevel = isSensitiveConfidential
    ? 'Confidential_NonPublic'
    : isCorruptionWhistleblower
      ? 'Corruption_PublicWhistleblower'
      : 'Standard';
  const isConfidential = isSensitiveConfidential;

  const targetAgencies = isSensitiveConfidential
    ? ['DCI Gender & Child Protection Desk', 'Childline Kenya 116', 'National Gender Commission', 'FIDA Kenya']
    : isCorruptionWhistleblower
      ? ['Ethics and Anti-Corruption Commission (EACC)', 'Directorate of Criminal Investigations (DCI)', 'Office of the Auditor General']
      : ['County & National Authorities'];

  const matchedAuthority =
    reportData.authority && reportData.authority.name && reportData.authority.id
      ? reportData.authority
      : getAuthorityForCategory(category, location.county, {
          locationText: `${location.town} ${location.address} ${location.ward} ${location.constituency}`,
          title: reportData.title,
          description: reportData.description,
          town: location.town,
          address: location.address,
          ward: location.ward
        });

  const cleanAuthority = sanitizeAuthority(matchedAuthority);
  const urgency = sanitizeUrgency(reportData.urgency || (isSensitiveConfidential ? 'Critical' : 'High'));
  const sanitizedPhotos = await sanitizePhotosForFirestore(reportData.photos || []);
  const cleanPhotos = sanitizedPhotos.length > 0 ? sanitizedPhotos : [DEFAULT_REPORT_PHOTO];
  const title = clampStr(reportData.title?.trim(), 300);
  const description = clampStr(reportData.description?.trim(), 5000);
  if (!title || !description) {
    throw new Error('Please enter both an issue title and detailed description before submitting.');
  }

  const reporterSource =
    reportData.reporter ||
    (currentUser
      ? {
          id: currentUser.id,
          name: currentUser.name,
          username: currentUser.username,
          avatarUrl: currentUser.avatarUrl,
          isAnonymous: false
        }
      : undefined);

  const cleanReporter = sanitizeReporter(
    reporterSource,
    isCorruptionWhistleblower || isSensitiveConfidential
  );

  const initialTimeline: TimelineEntry[] = [
    {
      id: `t-${Date.now()}-1`,
      status: 'Reported',
      timestamp: nowIso,
      actor: cleanReporter.isAnonymous ? 'Anonymous Citizen' : cleanReporter.name,
      note: isSensitiveConfidential
        ? 'Confidential report filed. Details encrypted and hidden from public feed.'
        : isCorruptionWhistleblower
          ? 'Corruption whistleblower case published on public board with reporter identity redacted.'
          : 'Civic report logged on FixMyCountry Kenya registry.'
    },
    {
      id: `t-${Date.now()}-2`,
      status: 'Sent to Authority',
      timestamp: nowIso,
      actor: 'FixMyCountry Routing Engine',
      note: `Case routed to ${cleanAuthority.name}.`
    }
  ];

  const status: ComplaintStatus = isSensitiveConfidential ? 'Sent to Authority' : 'Sent to Authority';

  if (isConfidential) {
    const confidentialPayload: Record<string, any> = {
      id: reportId,
      confidentialTrackingCode: trackingCode,
      referenceNumber: refNum,
      title,
      description,
      category: clampStr(category, 100),
      urgency,
      status,
      photos: cleanPhotos,
      location,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      authority: cleanAuthority,
      timeline: initialTimeline,
      sensitivityLevel: 'Confidential_NonPublic',
      isConfidential: true,
      targetProtectionAgencies: targetAgencies
    };
    if (typeof reportData.videoUrl === 'string' && reportData.videoUrl.trim()) {
      confidentialPayload.videoUrl = clampStr(reportData.videoUrl.trim(), 1000);
    }

    const path = `confidentialReports/${trackingCode}`;
    try {
      await setDoc(doc(db, 'confidentialReports', trackingCode), confidentialPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }

    return {
      ...(confidentialPayload as any),
      createdAt: nowIso,
      updatedAt: nowIso,
      reporter: cleanReporter,
      affectedCount: 1,
      affectedUserIds: [],
      views: 1,
      complaintTextEn: '',
      complaintTextSw: '',
      aiAnalysis: sanitizeAiAnalysis(reportData.aiAnalysis, category, urgency, location.town, true),
      comments: []
    };
  }

  // Only persist custom-written formal complaint text; default templates are generated client-side on read to save Firestore read/write units.
  const complaintTextEn = clampStr(reportData.complaintTextEn?.trim(), 10000, '');
  const complaintTextSw = clampStr(reportData.complaintTextSw?.trim(), 10000, '');

  const affectedUserIds = cleanReporter.id && !cleanReporter.isAnonymous ? [cleanReporter.id] : [];

  const publicPayload: Record<string, any> = {
    id: reportId,
    referenceNumber: refNum,
    title,
    description,
    category: clampStr(category, 100),
    urgency,
    status,
    photos: cleanPhotos,
    location,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    reporter: cleanReporter,
    affectedCount: 1,
    affectedUserIds,
    views: 1,
    authority: cleanAuthority,
    complaintTextEn,
    complaintTextSw,
    aiAnalysis: sanitizeAiAnalysis(reportData.aiAnalysis, category, urgency, location.town, false),
    timeline: initialTimeline,
    comments: [],
    sensitivityLevel,
    isConfidential: false,
    targetProtectionAgencies: targetAgencies
  };

  if (typeof reportData.videoUrl === 'string' && reportData.videoUrl.trim()) {
    publicPayload.videoUrl = clampStr(reportData.videoUrl.trim(), 1000);
  }
  if (isCorruptionWhistleblower) {
    publicPayload.confidentialTrackingCode = trackingCode;
  }

  const path = `reports/${reportId}`;
  try {
    await setDoc(doc(db, 'reports', reportId), publicPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    ...(publicPayload as any),
    createdAt: nowIso,
    updatedAt: nowIso
  };
}

export async function toggleAffectedInFirestore(
  report: IssueReport,
  actorId: string
): Promise<{ affectedCount: number; affectedUserIds: string[] }> {
  const existingIds = Array.isArray(report.affectedUserIds) ? [...report.affectedUserIds] : [];
  const idx = existingIds.indexOf(actorId);
  let nextCount = report.affectedCount || 0;

  if (idx >= 0) {
    existingIds.splice(idx, 1);
    nextCount = Math.max(0, nextCount - 1);
  } else {
    existingIds.push(actorId);
    nextCount += 1;
  }

  const boundedIds = existingIds.slice(0, 5000);
  const path = `reports/${report.id}`;
  try {
    await updateDoc(doc(db, 'reports', report.id), {
      affectedCount: nextCount,
      affectedUserIds: boundedIds,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  return { affectedCount: nextCount, affectedUserIds: boundedIds };
}

export async function addCommentInFirestore(
  report: IssueReport,
  comment: CommentEntry
): Promise<CommentEntry[]> {
  const cleanComment: CommentEntry = {
    id: clampStr(comment.id, 100, `c-${Date.now()}`),
    authorName: clampStr(comment.authorName, 150, 'Concerned Citizen'),
    authorUsername: clampStr(comment.authorUsername, 100, 'citizen'),
    content: clampStr(comment.content, 1000, ''),
    timestamp: comment.timestamp || new Date().toISOString(),
    likes: typeof comment.likes === 'number' ? comment.likes : 0,
    likedBy: Array.isArray(comment.likedBy) ? comment.likedBy : []
  };
  const existingComments = Array.isArray(report.comments) ? report.comments : [];
  if (existingComments.length >= 200) {
    throw new Error('This report has reached the maximum of 200 comments.');
  }
  const nextComments = [...existingComments, cleanComment];
  const path = `reports/${report.id}`;
  try {
    await updateDoc(doc(db, 'reports', report.id), {
      comments: nextComments,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  return nextComments;
}

export interface ResolutionAiVerificationInput {
  verified: boolean;
  confidence?: number;
  note?: string;
}

function isUploadedRasterDataImage(url: string): boolean {
  const trimmed = (url || '').trim();
  return (
    /^data:image\/(jpeg|jpg|png|webp|gif|bmp|avif);base64,/i.test(trimmed) &&
    trimmed.length > 100
  );
}

export async function resolveReportInFirestore(
  report: IssueReport,
  note: string,
  photoUrl: string,
  actor = 'Original Reporter',
  aiVerification?: ResolutionAiVerificationInput
): Promise<{ resolutionDetails: ResolutionDetails; timeline: TimelineEntry[] }> {
  const trimmedPhoto = (photoUrl || '').trim();
  if (!isUploadedRasterDataImage(trimmedPhoto)) {
    throw new Error('Please upload an image of the resolved case from your device before resolving.');
  }
  if (!aiVerification?.verified) {
    throw new Error('AI verification of the uploaded resolution photo is required before marking this complaint as resolved.');
  }

  const cleanPhoto = await compressSinglePhotoForFirestore(
    trimmedPhoto,
    '',
    260_000
  );
  if (!isUploadedRasterDataImage(cleanPhoto)) {
    throw new Error('The uploaded resolution photo could not be processed. Please choose a clear JPEG or PNG photo.');
  }

  const nowIso = new Date().toISOString();
  const confidenceVal =
    typeof aiVerification.confidence === 'number' && Number.isFinite(aiVerification.confidence)
      ? Math.max(0, Math.min(1, Math.round(aiVerification.confidence * 100) / 100))
      : undefined;

  const resolutionDetails: ResolutionDetails = {
    resolvedAt: nowIso,
    resolverNote: clampStr(note, 2000, 'Issue confirmed resolved with AI-verified photo evidence.'),
    resolutionPhotoUrl: cleanPhoto,
    communityDisputed: false,
    aiVerified: true,
    ...(confidenceVal !== undefined ? { aiConfidence: confidenceVal } : {}),
    ...(aiVerification.note ? { aiVerificationNote: clampStr(aiVerification.note, 500) } : {})
  };

  const nextTimeline: TimelineEntry[] = [
    ...(report.timeline || []),
    {
      id: `t-${Date.now()}`,
      status: 'Resolved' as ComplaintStatus,
      timestamp: nowIso,
      actor,
      note: resolutionDetails.resolverNote
    }
  ].slice(-50);

  const path = `reports/${report.id}`;
  try {
    await updateDoc(doc(db, 'reports', report.id), {
      status: 'Resolved',
      resolutionDetails,
      timeline: nextTimeline,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  return { resolutionDetails, timeline: nextTimeline };
}

export async function updateReportStatusInFirestore(
  report: IssueReport,
  newStatus: ComplaintStatus,
  note?: string,
  resolutionPhotoUrl?: string,
  aiVerification?: ResolutionAiVerificationInput
): Promise<void> {
  const nowIso = new Date().toISOString();
  const nextTimeline: TimelineEntry[] = [
    ...(report.timeline || []),
    {
      id: `t-${Date.now()}`,
      status: newStatus,
      timestamp: nowIso,
      actor: 'Administrator / Authority Official',
      note: clampStr(note, 500, `Status updated to ${newStatus}.`)
    }
  ].slice(-50);

  const updatePayload: Record<string, any> = {
    status: newStatus,
    timeline: nextTimeline,
    updatedAt: serverTimestamp()
  };

  if (newStatus === 'Resolved') {
    const trimmedPhoto = (resolutionPhotoUrl || '').trim();
    if (!isUploadedRasterDataImage(trimmedPhoto)) {
      throw new Error('Please upload an image of the resolved case before marking as Resolved.');
    }
    if (!aiVerification?.verified) {
      throw new Error('AI verification of the uploaded resolution photo is required before marking as Resolved.');
    }
    const cleanPhoto = await compressSinglePhotoForFirestore(
      trimmedPhoto,
      '',
      260_000
    );
    if (!isUploadedRasterDataImage(cleanPhoto)) {
      throw new Error('The uploaded resolution photo could not be processed. Please choose a clear JPEG or PNG photo.');
    }
    const confidenceVal =
      typeof aiVerification.confidence === 'number' && Number.isFinite(aiVerification.confidence)
        ? Math.max(0, Math.min(1, Math.round(aiVerification.confidence * 100) / 100))
        : undefined;

    updatePayload.resolutionDetails = {
      resolvedAt: nowIso,
      resolverNote: clampStr(note, 2000, 'Issue resolved and verified with AI-checked photo evidence.'),
      resolutionPhotoUrl: cleanPhoto,
      communityDisputed: false,
      aiVerified: true,
      ...(confidenceVal !== undefined ? { aiConfidence: confidenceVal } : {}),
      ...(aiVerification.note ? { aiVerificationNote: clampStr(aiVerification.note, 500) } : {})
    };
  }

  const path = `reports/${report.id}`;
  try {
    await updateDoc(doc(db, 'reports', report.id), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReportInFirestore(reportId: string): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await deleteDoc(doc(db, 'reports', reportId));
    if (lastPublicSnapshotReports) {
      lastPublicSnapshotReports = lastPublicSnapshotReports.filter((r) => r.id !== reportId);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function lookupConfidentialReportInFirestore(
  trackingCode: string
): Promise<Record<string, any> | null> {
  const cleanCode = trackingCode.trim().toUpperCase();
  if (!/^[A-Z0-9_\-]+$/.test(cleanCode)) return null;

  try {
    const snap = await getDoc(doc(db, 'confidentialReports', cleanCode));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      found: true,
      confidentialTrackingCode: data.confidentialTrackingCode || cleanCode,
      referenceNumber: data.referenceNumber,
      category: data.category,
      status: data.status,
      urgency: data.urgency,
      createdAt: toIsoString(data.createdAt),
      targetProtectionAgencies: data.targetProtectionAgencies || [
        'DCI Gender & Protection Desk',
        'Childline Kenya 116',
        'IPOA Special Oversight'
      ],
      timeline: Array.isArray(data.timeline) ? data.timeline : [],
      statusNote:
        data.timeline?.[data.timeline.length - 1]?.note ||
        'Case securely assigned to special agency officers.'
    };
  } catch {
    // Non-existent document triggers permission-denied under resource != null rule; treat as not found
    return null;
  }
}
