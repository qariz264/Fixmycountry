import { IssueReport, AuthorityInfo, AnalyticsStats } from '../types';

export function computeAnalyticsStats(reports: IssueReport[], authorities: AuthorityInfo[]): AnalyticsStats {
  const totalReports = reports.length;
  const reportsSent = reports.filter(r => r.status !== 'Reported' && r.status !== 'Verified').length;
  const reportsResolved = reports.filter(r => r.status === 'Resolved' || r.status === 'Closed').length;

  const countiesSet = new Set<string>();
  reports.forEach(r => {
    if (r.location?.county) {
      countiesSet.add(r.location.county);
    }
  });

  const uniqueUsers = new Set<string>();
  reports.forEach(r => {
    if (r.reporter?.id) uniqueUsers.add(r.reporter.id);
    else if (r.reporter?.name) uniqueUsers.add(r.reporter.name);
    if (r.affectedUserIds && Array.isArray(r.affectedUserIds)) {
      r.affectedUserIds.forEach(id => uniqueUsers.add(id));
    }
  });

  const countyCounts: Record<string, number> = {};
  const categoryCounts: Record<string, number> = {};
  const authorityCounts: Record<string, { totalHandled: number; resolvedCount: number }> = {};

  reports.forEach(r => {
    if (r.location?.county) {
      countyCounts[r.location.county] = (countyCounts[r.location.county] || 0) + 1;
    }
    if (r.category) {
      categoryCounts[r.category] = (categoryCounts[r.category] || 0) + 1;
    }
    if (r.authority?.name) {
      if (!authorityCounts[r.authority.name]) {
        authorityCounts[r.authority.name] = { totalHandled: 0, resolvedCount: 0 };
      }
      authorityCounts[r.authority.name].totalHandled += 1;
      if (r.status === 'Resolved' || r.status === 'Closed') {
        authorityCounts[r.authority.name].resolvedCount += 1;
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

  const authorityRankings = authorities.map(a => {
    const statsForAuth = authorityCounts[a.name] || { totalHandled: 0, resolvedCount: 0 };
    const responseRate = statsForAuth.totalHandled > 0 
      ? Math.round((statsForAuth.resolvedCount / statsForAuth.totalHandled) * 100) 
      : (a.responseRatePercent || 0);
    return {
      name: a.name,
      totalHandled: statsForAuth.totalHandled,
      avgDays: a.avgResolutionDays || 0,
      responseRate: responseRate
    };
  });

  let totalDays = 0;
  let resolvedCountWithDates = 0;
  reports.forEach(r => {
    if ((r.status === 'Resolved' || r.status === 'Closed') && r.resolutionDetails?.resolvedAt && r.createdAt) {
      const diffMs = new Date(r.resolutionDetails.resolvedAt).getTime() - new Date(r.createdAt).getTime();
      const diffDays = Math.max(0.1, Math.round((diffMs / (1000 * 60 * 60 * 24)) * 10) / 10);
      totalDays += diffDays;
      resolvedCountWithDates++;
    }
  });

  const avgResolutionDays = resolvedCountWithDates > 0 ? Math.round((totalDays / resolvedCountWithDates) * 10) / 10 : 0;
  const resolutionRatePercent = totalReports > 0 ? Math.round((reportsResolved / totalReports) * 100) : 0;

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
