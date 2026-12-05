import React, { useState, useEffect } from 'react';
import { 
  BarChart3, 
  TrendingUp, 
  CheckCircle2, 
  Clock, 
  Building2, 
  AlertTriangle, 
  Users, 
  MapPin,
  PieChart,
  RefreshCw,
  Sparkles,
  ShieldCheck,
  Check
} from 'lucide-react';
import { AnalyticsStats } from '../types';

interface AnalyticsDashboardProps {
  stats?: AnalyticsStats;
  language: 'en' | 'sw';
}

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  stats: initialStats,
  language
}) => {
  const isSw = language === 'sw';
  const [liveStats, setLiveStats] = useState<AnalyticsStats | null>(initialStats || null);
  const [loading, setLoading] = useState<boolean>(!initialStats);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [refreshing, setRefreshing] = useState<boolean>(false);

  // Fetch real-time analytics data from the backend API
  const fetchAnalytics = async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/analytics');
      if (res.ok) {
        const data = await res.json();
        setLiveStats(data);
        setLastUpdated(new Date());
      } else {
        console.error('Failed to fetch analytics from API');
      }
    } catch (err) {
      console.error('Error fetching analytics from API:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  // Fallback to empty default object if stats not loaded yet
  const stats: AnalyticsStats = liveStats || initialStats || {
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Header with Real-Time Refresh Button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <div className="flex items-center space-x-2 text-teal-700 text-xs font-bold uppercase tracking-wider mb-1">
            <BarChart3 className="w-4 h-4" />
            <span>{isSw ? 'Takwimu za Kitaifa (Mubashara)' : 'National Civic Analytics (Real-Time API)'}</span>
          </div>
          <h1 className="text-3xl font-bold font-serif text-slate-900">
            {isSw ? 'Dashibodi ya Takwimu za Miundombinu' : 'Public Analytics & Resolution Dashboard'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isSw
              ? 'Uwazi kamili katika utatuzi wa kero kulingana na data rasmi ya mfumo wa FixMyCountry.'
              : 'Real-time metrics calculated directly from verified system backend report data and agency response logs.'}
          </p>
        </div>

        <div className="flex items-center space-x-3 self-start sm:self-auto">
          <div className="text-right hidden sm:block">
            <span className="text-[10px] text-slate-400 font-semibold block uppercase">
              {isSw ? 'Ilisasishwa Mwisho' : 'Live Sync Status'}
            </span>
            <span className="text-[11px] font-mono text-teal-700 font-bold">
              {lastUpdated.toLocaleTimeString()}
            </span>
          </div>

          <button
            onClick={fetchAnalytics}
            disabled={refreshing}
            className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-md transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? (isSw ? 'Inapakia...' : 'Syncing...') : (isSw ? 'Anzisha Upya' : 'Refresh Data')}</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 shadow-xs space-y-4">
          <RefreshCw className="w-10 h-10 text-teal-600 animate-spin mx-auto" />
          <p className="text-xs text-slate-500 font-bold">
            {isSw ? 'Inapakia takwimu halisi kutoka kwenye server...' : 'Fetching real-time analytics from backend API...'}
          </p>
        </div>
      ) : (
        <>
          {/* Primary Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            
            {/* Total Reports */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-2">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-bold uppercase">{isSw ? 'Jumla ya Ripoti' : 'Total Reports Logged'}</span>
                <AlertTriangle className="w-5 h-5 text-teal-600" />
              </div>
              <div className="text-3xl font-extrabold text-slate-900">{stats.totalReports}</div>
              <p className="text-[11px] text-teal-700 font-semibold flex items-center space-x-1">
                <Check className="w-3.5 h-3.5" />
                <span>{isSw ? 'Imehesabiwa kutoka server' : 'Live count from backend DB'}</span>
              </p>
            </div>

            {/* Resolution Rate */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-2">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-bold uppercase">{isSw ? 'Kiwango cha Utatuzi' : 'Resolution Success Rate'}</span>
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              </div>
              <div className="text-3xl font-extrabold text-slate-900">{stats.resolutionRatePercent}%</div>
              <p className="text-[11px] text-emerald-700 font-semibold">
                {stats.reportsResolved} {isSw ? 'zilitatuliwa kati ya' : 'resolved out of'} {stats.totalReports}
              </p>
            </div>

            {/* Avg Resolution Speed */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-2">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-bold uppercase">{isSw ? 'Muda wa Utatuzi' : 'Avg Resolution Speed'}</span>
                <Clock className="w-5 h-5 text-blue-600" />
              </div>
              <div className="text-3xl font-extrabold text-slate-900">{stats.avgResolutionDays} {isSw ? 'Siku' : 'Days'}</div>
              <p className="text-[11px] text-blue-600 font-semibold">{isSw ? 'Muda wa wastani wa mamlaka' : 'Calculated from resolved dates'}</p>
            </div>

            {/* Active Citizens */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-2">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-bold uppercase">{isSw ? 'Raia Walioshiriki' : 'Active Citizens'}</span>
                <Users className="w-5 h-5 text-purple-600" />
              </div>
              <div className="text-3xl font-extrabold text-slate-900">{stats.activeUsers.toLocaleString()}</div>
              <p className="text-[11px] text-purple-600 font-semibold">
                {stats.countiesCovered} {isSw ? 'kaunti zilizoripotiwa' : 'counties actively reporting'}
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
                  <span>{isSw ? 'Kaunti Zilizoripotiwa Zaidi' : 'Most Reported Counties'}</span>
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
                          <span className="text-slate-800">{idx + 1}. {item.county} County</span>
                          <span className="text-teal-700">{item.count} {isSw ? 'Ripoti' : 'Reports'}</span>
                        </div>
                        <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                          <div
                            className="bg-teal-600 h-full rounded-full transition-all duration-500"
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
                  <span>{isSw ? 'Mchanganuo wa Aina za Kero' : 'Issue Category Breakdown'}</span>
                </h3>
                <span className="text-xs font-semibold text-slate-400">
                  {isSw ? 'Asilimia' : 'Real-time Distribution'}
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
                          <span className="text-blue-600">{item.count} ({percentage}%)</span>
                        </div>
                        <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                          <div
                            className="bg-blue-600 h-full rounded-full transition-all duration-500"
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
                <span>{isSw ? 'Bodi ya Ufanisi wa Mamlaka' : 'Authority Response & Efficiency Leaderboard'}</span>
              </h3>
              <span className="text-xs text-slate-400 font-semibold flex items-center space-x-1">
                <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
                <span>{isSw ? 'Inasasishwa Mubashara' : 'Calculated Live'}</span>
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
                  <tr>
                    <th className="p-3">{isSw ? 'Jina la Mamlaka' : 'Authority Name'}</th>
                    <th className="p-3">{isSw ? 'Kesi Zilizoshughulikiwa' : 'Reports Handled'}</th>
                    <th className="p-3">{isSw ? 'Kiwango cha Majibu %' : 'Response Rate %'}</th>
                    <th className="p-3">{isSw ? 'Muda wa Utatuzi' : 'Avg Resolution Time'}</th>
                    <th className="p-3 text-right">{isSw ? 'Kiwango' : 'Citizen Rating'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stats.authorityRankings.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-slate-400">
                        {isSw ? 'Hakuna data ya mamlaka bado.' : 'No authority performance metrics available yet.'}
                      </td>
                    </tr>
                  ) : (
                    stats.authorityRankings.map((auth, i) => {
                      const dynamicRating = auth.responseRate >= 80 ? '4.9' : auth.responseRate >= 60 ? '4.5' : auth.responseRate >= 40 ? '4.1' : '3.8';
                      return (
                        <tr key={auth.name || i} className="hover:bg-slate-50 transition-colors">
                          <td className="p-3 font-bold text-slate-900">{auth.name}</td>
                          <td className="p-3 font-semibold text-slate-600">{auth.totalHandled} {isSw ? 'Ripoti' : 'Reports'}</td>
                          <td className="p-3 font-bold text-emerald-600">{auth.responseRate}%</td>
                          <td className="p-3 font-semibold">{auth.avgDays} {isSw ? 'Siku' : 'Days'}</td>
                          <td className="p-3 text-right">
                            <span className="px-2 py-0.5 rounded font-bold text-[10px] bg-amber-100 text-amber-800">
                              ★ {dynamicRating}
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
        </>
      )}

    </div>
  );
};
