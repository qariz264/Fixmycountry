import React, { useState } from 'react';
import { 
  Search, 
  Filter, 
  MapPin, 
  ThumbsUp, 
  MessageSquare, 
  Eye, 
  Share2, 
  Bookmark, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Building2,
  FileCheck,
  Flame,
  ArrowUpDown
} from 'lucide-react';
import { IssueReport, FilterOptions, IssueCategory, UrgencyLevel, ComplaintStatus } from '../types';
import { KENYA_COUNTIES } from '../data/initialData';

interface PublicFeedProps {
  reports: IssueReport[];
  openReportDetail: (report: IssueReport) => void;
  toggleAffected: (reportId: string, e: React.MouseEvent) => void;
  bookmarkedIds: string[];
  toggleBookmark: (reportId: string, e: React.MouseEvent) => void;
  language: 'en' | 'sw';
  openReportModal: () => void;
}

export const PublicFeed: React.FC<PublicFeedProps> = ({
  reports,
  openReportDetail,
  toggleAffected,
  bookmarkedIds,
  toggleBookmark,
  language,
  openReportModal
}) => {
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredReports.map((report) => (
            <div
              key={report.id}
              onClick={() => openReportDetail(report)}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all cursor-pointer overflow-hidden flex flex-col justify-between group"
            >
              <div>
                {/* Photo Header */}
                <div className="relative h-48 bg-slate-100 overflow-hidden">
                  <img
                    src={report.photos[0]}
                    alt={report.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    referrerPolicy="no-referrer"
                  />
                  
                  {/* Badges Overlay */}
                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    <span className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold text-white shadow ${
                      report.urgency === 'Critical' ? 'bg-red-600' :
                      report.urgency === 'High' ? 'bg-amber-600' : 'bg-blue-600'
                    }`}>
                      {report.urgency}
                    </span>
                    <span className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-slate-900/80 text-slate-100 backdrop-blur">
                      {report.category}
                    </span>
                  </div>

                  <div className="absolute top-3 right-3 flex space-x-1">
                    <button
                      onClick={(e) => toggleBookmark(report.id, e)}
                      className={`p-1.5 rounded-lg backdrop-blur transition-colors ${
                        bookmarkedIds.includes(report.id)
                          ? 'bg-amber-500 text-white'
                          : 'bg-slate-900/60 text-white hover:bg-slate-900'
                      }`}
                    >
                      <Bookmark className="w-4 h-4 fill-current" />
                    </button>
                  </div>

                  <div className="absolute bottom-3 left-3 bg-slate-900/80 backdrop-blur text-white px-2 py-0.5 rounded text-[10px] font-mono">
                    Ref: {report.referenceNumber}
                  </div>
                </div>

                {/* Card Content Body */}
                <div className="p-5 space-y-3">
                  <div className="flex items-center space-x-1 text-xs font-bold text-teal-700">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{report.location.town}, {report.location.county}</span>
                  </div>

                  <h3 className="font-bold text-base text-slate-900 line-clamp-2 leading-snug">
                    {report.title}
                  </h3>

                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {report.description}
                  </p>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500 text-[11px]">
                      Reporter: <strong className="text-slate-800">
                        {report.sensitivityLevel === 'Corruption_PublicWhistleblower' || ['Corruption & Graft', 'Bribery & Kickbacks', 'Procurement Fraud', 'Land Grabbing'].includes(report.category)
                          ? 'Anonymous Whistleblower (Redacted)' 
                          : (report.reporter?.isAnonymous ? 'Anonymous Citizen' : `@${report.reporter?.username || 'citizen'}`)}
                      </strong>
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      report.status === 'Resolved' ? 'bg-emerald-100 text-emerald-800' :
                      report.status === 'In Progress' ? 'bg-amber-100 text-amber-800' :
                      'bg-slate-100 text-slate-800'
                    }`}>
                      {report.status}
                    </span>
                  </div>

                  {/* Authority Route */}
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 flex items-center justify-between text-[11px]">
                    <span className="flex items-center space-x-1.5 text-slate-700 font-medium truncate max-w-[210px]">
                      <Building2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span className="truncate font-semibold">{report.authority?.name || 'Local Authority'}</span>
                    </span>
                    {report.authority?.id === 'auth-nat-01' ? (
                      <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 shrink-0">
                        🛣️ KeNHA
                      </span>
                    ) : report.authority?.id === 'auth-nat-02' ? (
                      <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 shrink-0">
                        🏙️ KURA
                      </span>
                    ) : report.authority?.id === 'auth-nat-03' ? (
                      <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 shrink-0">
                        🌾 KeRRA
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-teal-700 shrink-0">
                        Authority
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom Actions Bar */}
              <div className="px-5 pb-5 pt-2 border-t border-slate-100 flex items-center justify-between">
                <button
                  onClick={(e) => toggleAffected(report.id, e)}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-teal-50 text-teal-700 hover:bg-teal-100 transition-colors text-xs font-bold"
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                  <span>{report.affectedCount} Affected</span>
                </button>

                <div className="flex items-center space-x-3 text-xs text-slate-400">
                  <span className="flex items-center space-x-1">
                    <Eye className="w-3.5 h-3.5" />
                    <span>{report.views}</span>
                  </span>
                  <span className="flex items-center space-x-1">
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{report.comments.length}</span>
                  </span>
                  <button onClick={(e) => handleShare(report, e)} className="hover:text-slate-600">
                    <Share2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

    </div>
  );
};
