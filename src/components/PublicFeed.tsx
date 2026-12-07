import React, { useState } from 'react';
import {
  Search,
  AlertTriangle
} from 'lucide-react';
import { IssueReport, IssueCategory, ComplaintStatus } from '../types';
import { KENYA_COUNTIES } from '../data/initialData';
import { ReportCard } from './ReportCard';

interface PublicFeedProps {
  reports: IssueReport[];
  openReportDetail: (report: IssueReport) => void;
  toggleAffected: (reportId: string, e: React.MouseEvent) => void;
  bookmarkedIds: string[];
  toggleBookmark: (reportId: string, e: React.MouseEvent) => void;
  language: 'en' | 'sw';
  openReportModal: () => void;
  hasMoreReports?: boolean;
  onLoadMoreReports?: () => Promise<void>;
}

export const PublicFeed: React.FC<PublicFeedProps> = ({
  reports,
  openReportDetail,
  toggleAffected,
  bookmarkedIds,
  toggleBookmark,
  language,
  openReportModal,
  hasMoreReports = false,
  onLoadMoreReports
}) => {
  const [loadingMore, setLoadingMore] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCounty, setSelectedCounty] = useState('All');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [selectedUrgency, setSelectedUrgency] = useState('All');
  const [sortBy, setSortBy] = useState<'recent' | 'trending' | 'severity' | 'most_affected'>('recent');

  const categoriesList: IssueCategory[] = [
    'Pothole', 'Flooding', 'Water Leak', 'Sewage', 'Broken Streetlight',
    'Illegal Dumping', 'Garbage', 'Broken Traffic Lights', 'Public Hospital',
    'Public School', 'Environment', 'Roads', 'Electricity', 'Public Safety',
    'Corruption & Graft', 'Bribery & Kickbacks', 'Procurement Fraud', 'Land Grabbing', 'Other'
  ];

  const statusesList: ComplaintStatus[] = [
    'Reported', 'Verified', 'Complaint Generated', 'Sent to Authority', 'Acknowledged', 'Assigned', 'In Progress', 'Resolved', 'Closed'
  ];

  // Filtering Logic
  let filteredReports = reports.filter(r => {
    // Strictly exclude confidential non-public reports from public feed
    if (r.isConfidential || r.sensitivityLevel === 'Confidential_NonPublic') {
      return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const match =
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.referenceNumber.toLowerCase().includes(q) ||
        r.location.town.toLowerCase().includes(q) ||
        r.location.county.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q);
      if (!match) return false;
    }

    if (selectedCounty !== 'All' && r.location.county.toLowerCase() !== selectedCounty.toLowerCase()) {
      return false;
    }

    if (selectedCategory !== 'All' && r.category.toLowerCase() !== selectedCategory.toLowerCase()) {
      return false;
    }

    if (selectedStatus !== 'All' && r.status.toLowerCase() !== selectedStatus.toLowerCase()) {
      return false;
    }

    if (selectedUrgency !== 'All' && r.urgency.toLowerCase() !== selectedUrgency.toLowerCase()) {
      return false;
    }

    return true;
  });

  // Sorting Logic
  if (sortBy === 'trending') {
    filteredReports.sort((a, b) => (b.affectedCount + b.views * 0.1) - (a.affectedCount + a.views * 0.1));
  } else if (sortBy === 'severity') {
    const urgencyWeight: Record<string, number> = { Critical: 4, High: 3, Medium: 2, Low: 1 };
    filteredReports.sort((a, b) => (urgencyWeight[b.urgency] || 0) - (urgencyWeight[a.urgency] || 0));
  } else if (sortBy === 'most_affected') {
    filteredReports.sort((a, b) => b.affectedCount - a.affectedCount);
  } else {
    filteredReports.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  const handleShare = (report: IssueReport, e: React.MouseEvent) => {
    e.stopPropagation();
    if (navigator.share) {
      navigator.share({
        title: report.title,
        text: `FixMyCountry Report ${report.referenceNumber}: ${report.title}`,
        url: window.location.href
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href);
      alert(`Report link for ${report.referenceNumber} copied to clipboard!`);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Search Header & CTA */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-serif text-slate-900">
            {language === 'sw' ? 'Daftari la Umma la Kero' : 'Public Complaint Registry'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {language === 'sw' ? 'Fuatilia, unga mkono, na uangalie maendeleo ya kila ripoti nchini Kenya.' : 'Explore, support, and track every civic report submitted across Kenya.'}
          </p>
        </div>

        <button
          onClick={openReportModal}
          className="h-10 px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs shadow-md shadow-teal-700/20 self-start md:self-auto flex items-center justify-center shrink-0 transition-all hover:scale-[1.02]"
        >
          {language === 'sw' ? '+ Ripoti Kero Mpya' : '+ Report New Issue'}
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs space-y-4">
        
        {/* Search Input Bar */}
        <div className="relative">
          <Search className="w-5 h-5 absolute left-3.5 top-3 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Keyword, Reference Number (e.g. FMC-2026-NBI-0842), Location, Category..."
            className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 font-medium focus:ring-2 focus:ring-teal-500"
          />
        </div>

        {/* Dropdown Filters Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">County</label>
            <select
              value={selectedCounty}
              onChange={(e) => setSelectedCounty(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
            >
              <option value="All">All Counties (47)</option>
              {KENYA_COUNTIES.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Category</label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
            >
              <option value="All">All Categories</option>
              {categoriesList.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Status</label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
            >
              <option value="All">All Statuses</option>
              {statusesList.map(st => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Urgency</label>
            <select
              value={selectedUrgency}
              onChange={(e) => setSelectedUrgency(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
            >
              <option value="All">All Urgencies</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Sort By</label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-teal-700"
            >
              <option value="recent">Most Recent</option>
              <option value="trending">Trending Hot</option>
              <option value="most_affected">Most Affected</option>
              <option value="severity">Highest Severity</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results Count Banner */}
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>Showing <strong>{filteredReports.length}</strong> public reports</span>
        {(selectedCounty !== 'All' || selectedCategory !== 'All' || selectedStatus !== 'All' || searchQuery) && (
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedCounty('All');
              setSelectedCategory('All');
              setSelectedStatus('All');
              setSelectedUrgency('All');
            }}
            className="text-teal-700 font-bold hover:underline"
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* Reports Grid */}
      {filteredReports.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-slate-200/80 shadow-xs space-y-3">
          <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
          <h3 className="text-lg font-bold text-slate-900">No Reports Found</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Try adjusting your search criteria or county filter to find public issues.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredReports.map((report) => (
              <ReportCard
                key={report.id}
                report={report}
                onOpenDetail={openReportDetail}
                onToggleAffected={toggleAffected}
                isBookmarked={bookmarkedIds.includes(report.id)}
                onToggleBookmark={toggleBookmark}
                onShare={handleShare}
                language={language}
                showViews={true}
              />
            ))}
          </div>

          {hasMoreReports && onLoadMoreReports && (
            <div className="flex justify-center pt-4">
              <button
                type="button"
                disabled={loadingMore}
                onClick={async () => {
                  setLoadingMore(true);
                  try {
                    await onLoadMoreReports();
                  } finally {
                    setLoadingMore(false);
                  }
                }}
                className="px-6 py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-semibold transition-colors disabled:opacity-50"
              >
                {loadingMore
                  ? (language === 'sw' ? 'Inapakia...' : 'Loading older reports...')
                  : (language === 'sw' ? 'Pakia Ripoti za Zamani' : 'Load Older Reports')}
              </button>
            </div>
          )}
        </>
      )}

    </div>
  );
};
