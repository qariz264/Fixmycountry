import { AnalyticsStats } from '../types';

export const ANALYTICS_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const ANALYTICS_CACHE_STORAGE_KEY = 'fmc_analytics_cache_v1';
const ANALYTICS_AUTO_ATTEMPT_KEY = 'fmc_analytics_auto_attempt_v1';
const AUTO_REFRESH_FAILURE_COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes retry backoff on failure

export const EMPTY_ANALYTICS_STATS: AnalyticsStats = {
  totalReports: 0,
  reportsSent: 0,
  reportsResolved: 0,
  countiesCovered: 0,
  activeUsers: 0,
  avgResolutionDays: 0,
  resolutionRatePercent: 0,
  topCounties: [],
  categoryBreakdown: [],
  authorityRankings: []
};

export interface CachedAnalyticsSnapshot {
  stats: AnalyticsStats;
  lastUpdated: string;
  source: 'local-cache' | 'server-cache' | 'admin-refresh' | 'daily-refresh';
}

export function isValidAnalyticsStats(val: unknown): val is AnalyticsStats {
  if (!val || typeof val !== 'object') return false;
  const obj = val as Record<string, unknown>;
  return (
    typeof obj.totalReports === 'number' &&
    Number.isFinite(obj.totalReports) &&
    typeof obj.reportsSent === 'number' &&
    typeof obj.reportsResolved === 'number' &&
    typeof obj.countiesCovered === 'number' &&
    typeof obj.activeUsers === 'number' &&
    typeof obj.avgResolutionDays === 'number' &&
    typeof obj.resolutionRatePercent === 'number' &&
    Array.isArray(obj.topCounties) &&
    Array.isArray(obj.categoryBreakdown) &&
    Array.isArray(obj.authorityRankings)
  );
}

export function loadCachedAnalytics(): CachedAnalyticsSnapshot | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(ANALYTICS_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed.lastUpdated !== 'string' ||
      !Number.isFinite(Date.parse(parsed.lastUpdated)) ||
      !isValidAnalyticsStats(parsed.stats)
    ) {
      return null;
    }
    return {
      stats: parsed.stats,
      lastUpdated: parsed.lastUpdated,
      source: parsed.source || 'local-cache'
    };
  } catch {
    return null;
  }
}

export function saveCachedAnalytics(
  stats: AnalyticsStats,
  lastUpdated = new Date().toISOString(),
  source: CachedAnalyticsSnapshot['source'] = 'local-cache',
  allowEmptyOverwrite = false
): CachedAnalyticsSnapshot {
  const existing = loadCachedAnalytics();
  // Never replace valid non-empty statistics with empty zeros unless explicitly requested
  if (!allowEmptyOverwrite && existing && existing.stats.totalReports > 0 && stats.totalReports === 0) {
    return existing;
  }

  const snapshot: CachedAnalyticsSnapshot = {
    stats,
    lastUpdated,
    source
  };

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(ANALYTICS_CACHE_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore storage quota errors
    }
  }
  return snapshot;
}

export function isAnalyticsCacheFresh(
  snapshot: CachedAnalyticsSnapshot | null,
  nowMs = Date.now()
): boolean {
  if (!snapshot) return false;
  const updatedMs = Date.parse(snapshot.lastUpdated);
  if (!Number.isFinite(updatedMs)) return false;
  return nowMs - updatedMs < ANALYTICS_CACHE_TTL_MS;
}

export function shouldAttemptAutoAnalyticsRefresh(
  snapshot: CachedAnalyticsSnapshot | null,
  nowMs = Date.now()
): boolean {
  if (isAnalyticsCacheFresh(snapshot, nowMs)) {
    return false;
  }
  if (typeof window === 'undefined' || !window.localStorage) {
    return true;
  }
  try {
    const rawAttempt = window.localStorage.getItem(ANALYTICS_AUTO_ATTEMPT_KEY);
    if (!rawAttempt) return true;
    const lastAttemptMs = Number(rawAttempt);
    if (Number.isFinite(lastAttemptMs) && nowMs - lastAttemptMs < AUTO_REFRESH_FAILURE_COOLDOWN_MS) {
      return false;
    }
  } catch {
    return true;
  }
  return true;
}

export function markAutoAnalyticsRefreshAttempt(nowMs = Date.now()): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(ANALYTICS_AUTO_ATTEMPT_KEY, String(nowMs));
  } catch {}
}
