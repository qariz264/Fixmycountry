import React from 'react';
import { 
  PlusCircle, 
  Search, 
  MapPin, 
  CheckCircle2, 
  Building2, 
  Users, 
  AlertTriangle, 
  TrendingUp, 
  ArrowRight, 
  ThumbsUp, 
  ShieldCheck, 
  MessageSquare, 
  Clock,
  CheckCircle,
  FileCheck,
  Heart
} from 'lucide-react';
import { AnalyticsStats, IssueReport } from '../types';

interface LandingPageProps {
  stats: AnalyticsStats;
  reports: IssueReport[];
  openReportModal: () => void;
  openReportDetail: (report: IssueReport) => void;
  setActiveTab: (tab: string) => void;
  toggleAffected: (reportId: string, e: React.MouseEvent) => void;
  language: 'en' | 'sw';
  openSupportModal?: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  stats,
  reports,
  openReportModal,
  openReportDetail,
  setActiveTab,
  toggleAffected,
  language,
  openSupportModal
}) => {
  const trendingReports = [...reports]
    .sort((a, b) => b.affectedCount - a.affectedCount)
    .slice(0, 3);

  const resolvedReports = reports.filter(r => r.status === 'Resolved' || r.resolutionDetails);

  return (
    <div className="space-y-16 pb-16">
      
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-teal-50/90 via-white to-slate-50 text-slate-900 rounded-3xl mx-4 sm:mx-6 lg:mx-8 mt-6 p-8 sm:p-12 lg:p-16 border border-teal-100 shadow-xl shadow-teal-900/5">
        {/* Subtle ambient decorative gradient blur */}
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-teal-400/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-cyan-400/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-4xl mx-auto text-center space-y-6">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight font-serif leading-tight text-slate-900">
            {language === 'sw' ? 'Ripoti. Fuatilia. Boresha Miundombinu.' : 'Report. Track. Improve Infrastructure.'}
          </h1>

          <p className="text-lg sm:text-xl text-slate-600 max-w-2xl mx-auto font-normal leading-relaxed">
            {language === 'sw'
              ? 'FixMyCountry inawapa raia uwezo wa kuripoti kero za miundombinu, kuungana na idara husika za serikali, na kujenga jamii yenye uwazi.'
              : 'FixMyCountry empowers citizens to report public issues, connect with the right government agencies, and build transparent communities.'}
          </p>

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={openReportModal}
              className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm shadow-lg shadow-teal-700/20 transition-all hover:scale-105 flex items-center justify-center space-x-2"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{language === 'sw' ? 'Ripoti Tatizo Sasa' : 'Report an Issue'}</span>
            </button>
            <button
              onClick={() => setActiveTab('feed')}
              className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-white hover:bg-slate-50 text-slate-800 font-bold text-sm border border-slate-300 shadow-sm transition-all hover:scale-105 flex items-center justify-center space-x-2"
            >
              <Search className="w-4 h-4 text-teal-600" />
              <span>{language === 'sw' ? 'Chunguza Ripoti' : 'Explore Reports'}</span>
            </button>
            {openSupportModal && (
              <button
                onClick={openSupportModal}
                className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/20 transition-all hover:scale-105 flex items-center justify-center space-x-2"
              >
                <Heart className="w-4 h-4 text-slate-950 fill-slate-950/30" />
                <span>{language === 'sw' ? 'Mchango wa Mfumo' : 'Support Us'}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Live Statistics Counter Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm text-center">
            <div className="w-10 h-10 mx-auto rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center mb-3">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="text-3xl font-extrabold text-slate-900">{stats.totalReports}</div>
            <div className="text-xs font-semibold text-slate-500 mt-1 uppercase tracking-wider">
              {language === 'sw' ? 'Jumla ya Ripoti' : 'Total Reports'}
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm text-center">
            <div className="w-10 h-10 mx-auto rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center mb-3">
              <FileCheck className="w-5 h-5" />
            </div>
            <div className="text-3xl font-extrabold text-slate-900">{stats.reportsSent}</div>
            <div className="text-xs font-semibold text-slate-500 mt-1 uppercase tracking-wider">
              {language === 'sw' ? 'Zilizotumwa kwa Mamlaka' : 'Reports Sent'}
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm text-center">
            <div className="w-10 h-10 mx-auto rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center mb-3">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="text-3xl font-extrabold text-slate-900">{stats.reportsResolved}</div>
            <div className="text-xs font-semibold text-slate-500 mt-1 uppercase tracking-wider">
              {language === 'sw' ? 'Zilizotatuliwa' : 'Reports Resolved'}
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm text-center">
            <div className="w-10 h-10 mx-auto rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center mb-3">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="text-3xl font-extrabold text-slate-900">{stats.countiesCovered} / 47</div>
            <div className="text-xs font-semibold text-slate-500 mt-1 uppercase tracking-wider">
              {language === 'sw' ? 'Kaunti Zilizohusishwa' : 'Counties Covered'}
            </div>
          </div>

          <div className="col-span-2 lg:col-span-1 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm text-center">
            <div className="w-10 h-10 mx-auto rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center mb-3">
              <Users className="w-5 h-5" />
            </div>
            <div className="text-3xl font-extrabold text-slate-900">{stats.activeUsers.toLocaleString()}</div>
            <div className="text-xs font-semibold text-slate-500 mt-1 uppercase tracking-wider">
              {language === 'sw' ? 'Raia Wanaoshiriki' : 'Active Citizens'}
            </div>
          </div>
        </div>
      </section>

      {/* Map Teaser Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-br from-teal-50 via-white to-slate-50 text-slate-900 rounded-3xl p-6 sm:p-8 lg:p-10 border border-teal-200/80 relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-8 shadow-md">
          <div className="space-y-4 max-w-2xl">
            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-teal-100 text-teal-800 text-xs font-bold uppercase">
              <MapPin className="w-3.5 h-3.5" />
              <span>{language === 'sw' ? 'Ramani ya Kitaifa' : 'Live Kenya Infrastructure Map'}</span>
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold font-serif text-slate-900">
              {language === 'sw' ? 'Angalia Hali ya Miundombinu Katika Kaunti Yako' : 'Visualize Public Infrastructure Health Across Kenya'}
            </h2>
            <p className="text-slate-600 text-sm leading-relaxed">
              {language === 'sw'
                ? 'Kutoka mashimo kwenye barabara za lami Nairobi hadi mabomba yaliyopasuka Mombasa na taa za mtaani zisizofanya kazi Kisumu. Fuatilia hali ya miundombinu katika kaunti zote 47 kwa wakati halisi.'
                : 'From potholes in Nairobi to water leaks in Mombasa and broken streetlights in Kisumu. Track infrastructure health across all 47 counties in real time.'}
            </p>
          </div>
          <button
            onClick={() => setActiveTab('map')}
            className="px-6 py-3.5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm flex items-center space-x-2 transition-all shrink-0 self-start md:self-center shadow-md shadow-teal-700/20"
          >
            <span>{language === 'sw' ? 'Fungua Ramani Kamili' : 'Open Full Interactive Map'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Top Trending Issues */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900 font-serif">
              {language === 'sw' ? 'Kero Zinazozungumziwa Zaidi' : 'Top Trending Issues'}
            </h2>
            <p className="text-sm text-slate-600">
              {language === 'sw' ? 'Ripoti zenye athari kubwa zaidi kwa raia hivi karibuni.' : 'Issues with highest citizen impact and upvotes across Kenya.'}
            </p>
          </div>
          <button
            onClick={() => setActiveTab('feed')}
            className="text-sm font-bold text-teal-700 hover:underline flex items-center space-x-1"
          >
            <span>{language === 'sw' ? 'Tazama Zote' : 'View All Feed'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {trendingReports.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center border border-slate-200/80 shadow-sm space-y-3">
            <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
            <h3 className="text-base font-bold text-slate-900">
              {language === 'sw' ? 'Hakuna Ripoti Zilizowasilishwa Bado' : 'No Public Reports Logged Yet'}
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {language === 'sw' ? 'Kuwa raia wa kwanza kuripoti kero ya miundombinu katika eneo lako.' : 'Be the first citizen to lodge a public issue and auto-generate an official complaint.'}
            </p>
            <button
              onClick={openReportModal}
              className="mt-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs shadow-md transition-all inline-flex items-center space-x-1.5"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{language === 'sw' ? 'Ripoti Tatizo Sasa' : 'Report First Issue'}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {trendingReports.map((report) => (
              <div
                key={report.id}
                onClick={() => openReportDetail(report)}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition-all cursor-pointer overflow-hidden group flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-48 overflow-hidden bg-slate-100">
                    <img
                      src={report.photos[0]}
                      alt={report.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute top-3 left-3 flex items-center space-x-2">
                      <span className={`px-2.5 py-1 rounded-md text-xs font-bold text-white shadow ${
                        report.urgency === 'Critical' ? 'bg-red-600' :
                        report.urgency === 'High' ? 'bg-amber-600' : 'bg-blue-600'
                      }`}>
                        {report.urgency}
                      </span>
                      <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-slate-900/80 text-white backdrop-blur">
                        {report.category}
                      </span>
                    </div>
                    <div className="absolute bottom-3 right-3 bg-slate-900/80 backdrop-blur text-white px-2 py-0.5 rounded text-[11px] font-mono">
                      {report.referenceNumber}
                    </div>
                  </div>

                  <div className="p-5 space-y-3">
                    <div className="flex items-center space-x-1 text-xs font-bold text-teal-700">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{report.location.town}, {report.location.county} County</span>
                    </div>

                    <h3 className="font-bold text-base text-slate-900 line-clamp-2 leading-snug">
                      {report.title}
                    </h3>

                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {report.description}
                    </p>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                      <span className="font-semibold text-slate-700">
                        {report.authority?.name || 'Local Authority'}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                        {report.status}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-2 border-t border-slate-100 flex items-center justify-between">
                  <button
                    onClick={(e) => toggleAffected(report.id, e)}
                    className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-teal-50 text-teal-700 hover:bg-teal-100 transition-colors text-xs font-bold"
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span>{report.affectedCount || 0} {language === 'sw' ? 'Walioathiriwa' : 'Affected'}</span>
                  </button>

                  <div className="flex items-center space-x-3 text-xs text-slate-400">
                    <span className="flex items-center space-x-1">
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{report.comments?.length || 0}</span>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recent Successful Resolutions ("Before vs After" Showcase) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div>
          <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold uppercase mb-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
            <span>{language === 'sw' ? 'Matokeo Yaliyohakikishwa' : 'Proven Impact'}</span>
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900 font-serif">
            {language === 'sw' ? 'Kazi Zilizotatuliwa Hivi Karibuni' : 'Recent Successful Resolutions'}
          </h2>
          <p className="text-sm font-medium text-slate-700">
            {language === 'sw' ? 'Tazama mabadiliko halisi yaliyofanywa baada ya raia kuripoti.' : 'Real infrastructure fixes verified by original reporting citizens.'}
          </p>
        </div>

        {resolvedReports.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 text-center border border-slate-200/80 shadow-sm space-y-2">
            <CheckCircle2 className="w-8 h-8 text-slate-500 mx-auto" />
            <h3 className="text-sm font-bold text-slate-900">
              {language === 'sw' ? 'Hakuna Ripoti Zilizotatuliwa Bado' : 'No Resolved Issues Yet'}
            </h3>
            <p className="text-xs font-medium text-slate-600 max-w-sm mx-auto">
              {language === 'sw' ? 'Kero zikitatuliwa na mamlaka husika, zitaonyeshwa hapa.' : 'Resolved community issues verified by citizens will appear here.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {resolvedReports.slice(0, 2).map((report) => (
              <div
                key={report.id}
                onClick={() => openReportDetail(report)}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 cursor-pointer hover:border-teal-500 transition-colors"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-slate-700">{report.referenceNumber}</span>
                  <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-700" />
                    <span>RESOLVED</span>
                  </span>
                </div>

                <h3 className="font-bold text-base text-slate-900 mb-2">{report.title}</h3>
                <p className="text-xs font-medium text-slate-800 mb-4">{report.resolutionDetails?.resolverNote}</p>

                {/* Before vs After comparison */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="relative rounded-xl overflow-hidden h-36 border border-slate-200">
                    <img src={report.photos[0]} alt="Before repair" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded text-[10px] font-bold bg-red-600 text-white">
                      BEFORE REPORT
                    </span>
                  </div>
                  <div className="relative rounded-xl overflow-hidden h-36 border border-slate-200">
                    <img src={report.resolutionDetails?.resolutionPhotoUrl || report.photos[0]} alt="After repair" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-600 text-white">
                      AFTER REPAIR
                    </span>
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                  <span>Handled by: <strong className="text-slate-900">{report.authority?.name || 'Authority'}</strong></span>
                  <span className="text-teal-800 font-bold hover:underline">View Proof &amp; Timeline &rarr;</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Call to Action Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-r from-teal-700 to-teal-800 text-white rounded-3xl p-8 sm:p-12 text-center space-y-4 shadow-xl">
          <h2 className="text-3xl font-bold font-serif text-white">
            {language === 'sw' ? 'Tayari Kuboresha Mtaa Wako?' : 'Ready to Fix Infrastructure in Your Ward?'}
          </h2>
          <p className="text-teal-100 text-sm max-w-xl mx-auto">
            {language === 'sw'
              ? 'Ripoti tatizo leo kwa picha na GPS. AI itatambua mamlaka husika na kutengeneza lalamiko rasmi mara moja.'
              : 'Take a photo, upload your GPS location, and let FixMyCountry handle authority routing and complaint generation automatically.'}
          </p>
          <div className="pt-2">
            <button
              onClick={openReportModal}
              className="px-8 py-4 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm shadow-lg transition-all hover:scale-105 inline-flex items-center space-x-2"
            >
              <PlusCircle className="w-5 h-5" />
              <span>{language === 'sw' ? 'Anza Kuripoti Hapa' : 'Report an Infrastructure Issue'}</span>
            </button>
          </div>
        </div>
      </section>

    </div>
  );
};
