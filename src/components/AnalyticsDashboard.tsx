import React, { useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Clock,
  Building2,
  AlertTriangle,
  Users,
  MapPin,
  PieChart,
  RefreshCw,
  ShieldCheck,
  Check
} from 'lucide-react';
import { AnalyticsStats } from '../types';
import { isFirestoreQuotaError } from '../firebase';

interface AnalyticsDashboardProps {
  stats: AnalyticsStats;
  language: 'en' | 'sw';
  lastUpdatedAt?: string | null;
  isAdmin?: boolean;
  onRefreshLiveStats?: () => Promise<void>;
}

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  stats,
  language,
  lastUpdatedAt,
  isAdmin = false,
  onRefreshLiveStats
}) => {
  const isSw = language === 'sw';
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  const formattedLastUpdated = (() => {
    if (!lastUpdatedAt) {
      return isSw ? 'Inasubiri sasisho la kwanza' : 'Awaiting first 24h sync';
    }
    const parsed = new Date(lastUpdatedAt);
    if (Number.isNaN(parsed.getTime())) {
      return isSw ? 'Inasubiri sasisho la kwanza' : 'Awaiting first 24h sync';
    }
    return parsed.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  })();

  const handleManualLiveRefresh = async () => {
    if (!isAdmin || !onRefreshLiveStats || refreshing) return;
    setRefreshing(true);
    setRefreshError(null);
    try {
      await onRefreshLiveStats();
    } catch (err: any) {
      if (isFirestoreQuotaError(err)) {
        setRefreshError(
          isSw
            ? 'Kiwango cha usomaji wa bure cha hifadhidata ya wingu kimefikiwa (hurejeshwa saa 6 usiku Pacific). Takwimu za hifadhi zimehifadhiwa.'
            : 'Cloud database daily free read quota has been reached (resets at midnight Pacific). Showing cached analytics.'
        );
      } else {
        const raw = typeof err?.message === 'string' ? err.message.trim() : '';
        const looksLikeJson = raw.startsWith('{') && raw.endsWith('}');
        setRefreshError(
          !looksLikeJson && raw
            ? raw
            : isSw
              ? 'Imeshindwa kusasisha takwimu za moja kwa moja. Matokeo yaliyohifadhiwa yamehifadhiwa.'
              : 'Unable to refresh live statistics right now. Cached results are preserved.'
        );
      }
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header with 24-Hour Cached Update Timestamp & Admin-Only Live Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <div className="flex items-center space-x-2 text-teal-700 text-xs font-bold uppercase tracking-wider mb-1">
            <BarChart3 className="w-4 h-4" />
            <span>
              {isSw
                ? 'Takwimu za Kitaifa (Hifadhi ya Saa 24)'
                : 'National Civic Analytics (24-Hour Cached Snapshot)'}
            </span>
          </div>
          <h1 className="text-3xl font-bold font-serif text-slate-900">
            {isSw
              ? 'Dashibodi ya Takwimu za Miundombinu'
              : 'Public Analytics & Resolution Dashboard'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isSw
              ? 'Takwimu husasishwa kiotomatiki kila baada ya saa 24 ili kulinda kasi ya mfumo.'
              : 'Statistics update automatically once every 24 hours and are served from shared cache without triggering extra database reads.'}
          </p>
        </div>

        <div className="flex flex-col sm:items-end gap-2 self-start sm:self-auto">
          <div className="sm:text-right">
            <span className="text-[10px] text-slate-400 font-semibold block uppercase">
              {isSw ? 'Sasisho la Mwisho Lililofanikiwa' : 'Last Successful Update'}
            </span>
            <span className="text-xs font-mono text-teal-700 font-bold">
              {formattedLastUpdated}
            </span>
          </div>

          {isAdmin && onRefreshLiveStats ? (
            <button
              type="button"
              onClick={handleManualLiveRefresh}
              disabled={refreshing}
              className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-md transition-all disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              <span>
                {refreshing
                  ? isSw
                    ? 'Inasasisha...'
                    : 'Refreshing...'
                  : isSw
                    ? 'Sasisha Takwimu Mubashara'
                    : 'Refresh Live Statistics'}
              </span>
            </button>
          ) : (
            <span className="text-[11px] font-medium text-slate-500">
              {isSw
                ? 'Husasishwa kila saa 24 · Usasishaji wa moja kwa moja ni wa msimamizi pekee'
                : 'Auto-updates every 24h · Live refresh restricted to administrators'}
            </span>
          )}
        </div>
      </div>

      {refreshError && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl px-4 py-3 text-xs font-semibold flex items-center justify-between">
          <span>{refreshError}</span>
          <button
            type="button"
            onClick={() => setRefreshError(null)}
            className="text-amber-800 font-bold hover:underline ml-4 whitespace-nowrap"
          >
            {isSw ? 'Funga' : 'Dismiss'}
          </button>
        </div>
      )}

      {/* Primary Metrics Grid (Served from 24-hour cached snapshot) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Total Reports */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase">
              {isSw ? 'Jumla ya Ripoti' : 'Total Reports Logged'}
            </span>
            <AlertTriangle className="w-5 h-5 text-teal-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900">{stats.totalReports}</div>
          <p className="text-[11px] text-teal-700 font-semibold flex items-center space-x-1">
            <Check className="w-3.5 h-3.5" />
            <span>{isSw ? 'Ripoti halisi za wananchi' : 'Cached civic report count'}</span>
          </p>
        </div>

        {/* Resolution Rate */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase">
              {isSw ? 'Kiwango cha Utatuzi' : 'Resolution Success Rate'}
            </span>
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900">
            {stats.resolutionRatePercent}%
          </div>
          <p className="text-[11px] text-emerald-700 font-semibold">
            {stats.reportsResolved} {isSw ? 'zilitatuliwa kati ya' : 'resolved out of'}{' '}
            {stats.totalReports}
          </p>
        </div>

        {/* Avg Resolution Speed */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase">
              {isSw ? 'Muda wa Utatuzi' : 'Avg Resolution Speed'}
            </span>
            <Clock className="w-5 h-5 text-blue-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900">
            {stats.avgResolutionDays} {isSw ? 'Siku' : 'Days'}
          </div>
          <p className="text-[11px] text-blue-600 font-semibold">
            {isSw ? 'Muda wa wastani wa mamlaka' : 'Calculated from resolved dates'}
          </p>
        </div>

        {/* Active Citizens */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase">
              {isSw ? 'Raia Walioshiriki' : 'Active Citizens'}
            </span>
            <Users className="w-5 h-5 text-purple-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900">
            {stats.activeUsers.toLocaleString()}
          </div>
          <p className="text-[11px] text-purple-600 font-semibold">
            {stats.countiesCovered}{' '}
            {isSw ? 'kaunti zilizoripotiwa' : 'counties actively reporting'}
          </p>
        </div>
      </div>

      {/* Breakdown Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Most Reported Counties */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-base text-slate-900 flex items-center space-x-2">
              <MapPin className="w-5 h-5 text-teal-600" />
              <span>
                {isSw ? 'Kaunti Zilizoripotiwa Zaidi' : 'Most Reported Counties'}
              </span>
            </h3>
            <span className="text-xs font-semibold text-slate-400">
              {isSw ? 'Kaunti za Juu' : 'Top Regional Distribution'}
            </span>
          </div>

          <div className="space-y-3">
            {stats.topCounties.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                {isSw ? 'Hakuna ripoti za kaunti bado' : 'No county reports logged yet.'}
              </p>
            ) : (
              stats.topCounties.map((item, idx) => {
                const maxCount = stats.topCounties[0]?.count || 1;
                const percentage = Math.round((item.count / maxCount) * 100);

                return (
                  <div key={item.county} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-800">
                        {idx + 1}. {item.county} County
                      </span>
                      <span className="text-teal-700">
                        {item.count} {isSw ? 'Ripoti' : 'Reports'}
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                      <div
                        className="bg-teal-600 h-full rounded-full transition-all duration-300"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Issue Category Breakdown */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-base text-slate-900 flex items-center space-x-2">
              <PieChart className="w-5 h-5 text-blue-600" />
              <span>
                {isSw ? 'Mchanganuo wa Aina za Kero' : 'Issue Category Breakdown'}
              </span>
            </h3>
            <span className="text-xs font-semibold text-slate-400">
              {isSw ? 'Asilimia' : '24h Cached Distribution'}
            </span>
          </div>

          <div className="space-y-3">
            {stats.categoryBreakdown.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                {isSw ? 'Hakuna takwimu za jamii ya kero bado' : 'No issue category data yet.'}
              </p>
            ) : (
              stats.categoryBreakdown.slice(0, 6).map((item) => {
                const totalCat = stats.totalReports || 1;
                const percentage = Math.round((item.count / totalCat) * 100);

                return (
                  <div key={item.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-800">{item.category}</span>
                      <span className="text-blue-600">
                        {item.count} ({percentage}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                      <div
                        className="bg-blue-600 h-full rounded-full transition-all duration-300"
                        style={{ width: `${Math.max(8, percentage)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Authorities Responsiveness Ranking Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="font-bold text-base text-slate-900 flex items-center space-x-2">
            <Building2 className="w-5 h-5 text-amber-600" />
            <span>
              {isSw
                ? 'Bodi ya Ufanisi wa Mamlaka'
                : 'Authority Response & Efficiency Leaderboard'}
            </span>
          </h3>
          <span className="text-xs text-slate-400 font-semibold flex items-center space-x-1">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
            <span>{isSw ? 'Hifadhi ya Saa 24' : '24h Cached Snapshot'}</span>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
              <tr>
                <th className="p-3">{isSw ? 'Jina la Mamlaka' : 'Authority Name'}</th>
                <th className="p-3">
                  {isSw ? 'Kesi Zilizoshughulikiwa' : 'Reports Handled'}
                </th>
                <th className="p-3">
                  {isSw ? 'Kiwango cha Majibu %' : 'Response Rate %'}
                </th>
                <th className="p-3">
                  {isSw ? 'Muda wa Utatuzi' : 'Avg Resolution Time'}
                </th>
                <th className="p-3 text-right">{isSw ? 'Kiwango' : 'Citizen Rating'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stats.authorityRankings.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-slate-400">
                    {isSw
                      ? 'Hakuna ripoti za mamlaka zilizowasilishwa bado.'
                      : 'No authority cases submitted by citizens yet.'}
                  </td>
                </tr>
              ) : (
                stats.authorityRankings.map((auth, i) => {
                  const dynamicRating =
                    auth.responseRate >= 80
                      ? '4.9'
                      : auth.responseRate >= 60
                        ? '4.5'
                        : auth.responseRate >= 40
                          ? '4.1'
                          : auth.responseRate > 0
                            ? '3.5'
                            : 'Pending';
                  return (
                    <tr key={auth.name || i} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 font-bold text-slate-900">{auth.name}</td>
                      <td className="p-3 font-semibold text-slate-600">
                        {auth.totalHandled} {isSw ? 'Ripoti' : 'Reports'}
                      </td>
                      <td className="p-3 font-bold text-emerald-600">
                        {auth.responseRate}%
                      </td>
                      <td className="p-3 font-semibold">
                        {auth.avgDays > 0 ? `${auth.avgDays} ${isSw ? 'Siku' : 'Days'}` : '—'}
                      </td>
                      <td className="p-3 text-right">
                        <span className="px-2 py-0.5 rounded font-bold text-[10px] bg-amber-100 text-amber-800">
                          {dynamicRating === 'Pending' ? 'Pending' : `★ ${dynamicRating}`}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
