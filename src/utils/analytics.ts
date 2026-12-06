import { IssueReport, AuthorityInfo, AnalyticsStats } from '../types';

export function computeAnalyticsStats(
  reports: IssueReport[],
  _authorities: AuthorityInfo[]
): AnalyticsStats {
  const totalReports = reports.length;
  const reportsSent = reports.filter(
    (r) => r.status !== 'Reported' && r.status !== 'Verified'
  ).length;
  const reportsResolved = reports.filter(
    (r) => r.status === 'Resolved' || r.status === 'Closed'
  ).length;

  const countiesSet = new Set<string>();
  const uniqueUsers = new Set<string>();
  const countyCounts: Record<string, number> = {};
  const categoryCounts: Record<string, number> = {};
  const authorityCounts: Record<
    string,
    { totalHandled: number; resolvedCount: number; totalDays: number; resolvedWithDates: number }
  > = {};

  let totalDays = 0;
  let resolvedCountWithDates = 0;

  reports.forEach((r) => {
    if (r.location?.county) {
      countiesSet.add(r.location.county);
      countyCounts[r.location.county] = (countyCounts[r.location.county] || 0) + 1;
    }

    if (r.category) {
      categoryCounts[r.category] = (categoryCounts[r.category] || 0) + 1;
    }

    if (r.reporter?.id && r.reporter.id !== 'anon' && r.reporter.id !== 'anon-whistleblower') {
      uniqueUsers.add(r.reporter.id);
    } else if (r.reporter?.name && !r.reporter?.isAnonymous) {
      uniqueUsers.add(r.reporter.name);
    } else if (r.id) {
      // Count distinct anonymous citizen submissions without inflating
      uniqueUsers.add(`submission:${r.id}`);
    }

    if (Array.isArray(r.affectedUserIds)) {
      r.affectedUserIds.forEach((id) => {
        if (id) uniqueUsers.add(id);
      });
    }

    const isResolved = r.status === 'Resolved' || r.status === 'Closed';
    let resolutionDays: number | null = null;
    if (isResolved && r.resolutionDetails?.resolvedAt && r.createdAt) {
      const diffMs =
        new Date(r.resolutionDetails.resolvedAt).getTime() - new Date(r.createdAt).getTime();
      if (Number.isFinite(diffMs) && diffMs >= 0) {
        resolutionDays = Math.max(0.1, Math.round((diffMs / (1000 * 60 * 60 * 24)) * 10) / 10);
        totalDays += resolutionDays;
        resolvedCountWithDates++;
      }
    }

    if (r.authority?.name) {
      if (!authorityCounts[r.authority.name]) {
        authorityCounts[r.authority.name] = {
          totalHandled: 0,
          resolvedCount: 0,
          totalDays: 0,
          resolvedWithDates: 0
        };
      }
      const entry = authorityCounts[r.authority.name];
      entry.totalHandled += 1;
      if (isResolved) {
        entry.resolvedCount += 1;
        if (resolutionDays !== null) {
          entry.totalDays += resolutionDays;
          entry.resolvedWithDates += 1;
        }
      }
    }
  });

  const topCounties = Object.entries(countyCounts)
    .map(([county, count]) => ({ county, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const categoryBreakdown = Object.entries(categoryCounts)
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  // Only list authorities with actual user-submitted cases (no generic 0-report placeholders)
  const authorityRankings = Object.entries(authorityCounts)
    .filter(([, s]) => s.totalHandled > 0)
    .map(([name, s]) => ({
      name,
      totalHandled: s.totalHandled,
      avgDays:
        s.resolvedWithDates > 0
          ? Math.round((s.totalDays / s.resolvedWithDates) * 10) / 10
          : 0,
      responseRate: Math.round((s.resolvedCount / s.totalHandled) * 100)
    }))
    .sort((a, b) => b.totalHandled - a.totalHandled || b.responseRate - a.responseRate);

  const avgResolutionDays =
    resolvedCountWithDates > 0
      ? Math.round((totalDays / resolvedCountWithDates) * 10) / 10
      : 0;
  const resolutionRatePercent =
    totalReports > 0 ? Math.round((reportsResolved / totalReports) * 100) : 0;

  return {
    totalReports,
    reportsSent,
    reportsResolved,
    countiesCovered: countiesSet.size,
    activeUsers: uniqueUsers.size,
    avgResolutionDays,
    resolutionRatePercent,
    topCounties,
    categoryBreakdown,
    authorityRankings
  };
}
