import React, { useState } from 'react';
import { 
  Building2, 
  Search, 
  Mail, 
  Phone, 
  Globe, 
  MapPin, 
  CheckCircle2, 
  Copy, 
  ExternalLink,
  ShieldCheck,
  Clock,
  Award
} from 'lucide-react';
import { AuthorityInfo } from '../types';
import { KENYA_COUNTIES } from '../data/initialData';

interface AuthorityDirectoryProps {
  authorities: AuthorityInfo[];
  language: 'en' | 'sw';
}

export const AuthorityDirectory: React.FC<AuthorityDirectoryProps> = ({
  authorities,
  language
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLevel, setSelectedLevel] = useState('All');
  const [selectedCounty, setSelectedCounty] = useState('All');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const filteredAuthorities = authorities.filter(a => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const match =
        (a.name && a.name.toLowerCase().includes(q)) ||
        (a.department && a.department.toLowerCase().includes(q)) ||
        (a.email && a.email.toLowerCase().includes(q)) ||
        (a.county && a.county.toLowerCase().includes(q));
      if (!match) return false;
    }

    if (selectedLevel !== 'All' && a.level.toLowerCase() !== selectedLevel.toLowerCase()) {
      return false;
    }

    if (selectedCounty !== 'All' && a.county?.toLowerCase() !== selectedCounty.toLowerCase()) {
      return false;
    }

    return true;
  });

  const handleCopyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 2000);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Header */}
      <div>
        <div className="flex items-center space-x-2 text-teal-700 text-xs font-bold uppercase tracking-wider mb-1">
          <Building2 className="w-4 h-4" />
          <span>{language === 'sw' ? 'Orodha ya Mamlaka za Serikali' : 'Official Public Contact Registry'}</span>
        </div>
        <h1 className="text-3xl font-bold font-serif text-slate-900">
          {language === 'sw' ? 'Saraka ya Mamlaka na Idara' : 'Government Authority Directory'}
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {language === 'sw'
            ? 'Orodha ya kiofisi ya idara za kaunti, mashirika ya kitaifa, na huduma za umma zilizo na mamlaka ya kutatua kero.'
            : 'Verified contacts for Kenyan county departments, national infrastructure agencies, and public utilities.'}
        </p>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
        <div className="relative">
          <Search className="w-5 h-5 absolute left-3.5 top-3 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search authority by name (e.g. KeNHA, Nairobi Water, KPLC), department, or email..."
            className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 font-medium focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Jurisdiction Level</label>
            <select
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800"
            >
              <option value="All">All Levels (National, County, Utility)</option>
              <option value="National">National Authority (KeNHA, KURA, NEMA)</option>
              <option value="County">County Government Dept</option>
              <option value="Utility">Public Utility Company (NCWSC, KPLC)</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">County Filter</label>
            <select
              value={selectedCounty}
              onChange={(e) => setSelectedCounty(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800"
            >
              <option value="All">All Counties / National</option>
              {KENYA_COUNTIES.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Directory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredAuthorities.map((auth) => (
          <div
            key={auth.id}
            className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs flex flex-col justify-between space-y-4 hover:border-teal-500 transition-colors"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded text-[10px] font-extrabold bg-teal-50 text-teal-700 border border-teal-200/60 mb-1">
                    <ShieldCheck className="w-3 h-3 text-teal-600" />
                    <span>{auth.level} Authority</span>
                  </span>
                  <h3 className="font-extrabold text-base text-slate-900 leading-snug">
                    {auth.name}
                  </h3>
                </div>
                {auth.verified && (
                  <span className="p-1 rounded-full bg-emerald-100 text-emerald-700" title="Verified Authority">
                    <CheckCircle2 className="w-4 h-4" />
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-500 font-medium">
                Department: <strong className="text-slate-800">{auth.department}</strong>
              </p>

              <div className="text-[11px] text-slate-400 flex items-center space-x-1 pb-1">
                <MapPin className="w-3.5 h-3.5 text-teal-600" />
                <span>{auth.address || `${auth.county || 'National'} Jurisdiction`}</span>
              </div>

              {/* Contact Buttons */}
              <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
                <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50">
                  <span className="flex items-center space-x-2 text-slate-700 font-mono text-[11px]">
                    <Mail className="w-3.5 h-3.5 text-teal-600" />
                    <span className="truncate max-w-[170px]">{auth.email}</span>
                  </span>
                  <button
                    onClick={() => handleCopyText(auth.email, `email-${auth.id}`)}
                    className="text-[10px] font-bold text-teal-700 hover:underline"
                  >
                    {copiedField === `email-${auth.id}` ? 'Copied!' : 'Copy'}
                  </button>
                </div>

                <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50">
                  <span className="flex items-center space-x-2 text-slate-700 font-mono text-[11px]">
                    <Phone className="w-3.5 h-3.5 text-teal-600" />
                    <span>{auth.phone}</span>
                  </span>
                  <button
                    onClick={() => handleCopyText(auth.phone, `phone-${auth.id}`)}
                    className="text-[10px] font-bold text-teal-700 hover:underline"
                  >
                    {copiedField === `phone-${auth.id}` ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              {auth.website ? (
                <a
                  href={auth.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-bold text-teal-700 hover:underline flex items-center space-x-1"
                >
                  <span>Official Portal</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : <span />}

              <a
                href={`mailto:${auth.email}?subject=FixMyCountry Civic Complaint Notice`}
                className="px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold flex items-center space-x-1"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email Directly</span>
              </a>
            </div>
          </div>
        ))}
      </div>

    </div>
  );
};
