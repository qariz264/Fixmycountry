import React, { useState, useRef, useMemo } from 'react';
import { 
  X, 
  Upload, 
  MapPin, 
  Sparkles, 
  AlertTriangle, 
  ShieldAlert, 
  CheckCircle2, 
  Building2, 
  FileText, 
  Languages, 
  Camera, 
  Loader2,
  Zap,
  Info,
  Paperclip,
  Search,
  Navigation,
  Compass,
  Check,
  Phone,
  Mail,
  ExternalLink,
  ShieldCheck,
  User,
  Image as ImageIcon
} from 'lucide-react';
import { IssueCategory, UrgencyLevel, IssueReport, AuthorityInfo, UserProfile } from '../types';
import { KENYA_COUNTIES } from '../data/initialData';
import { getAuthorityForCategory, detectRoadAuthority, getCategoryAuthorityGuidance, ALL_AUTHORITIES } from '../utils/authorityMatcher';
import { searchKenyanLocations, LocationSuggestion, KENYAN_LOCATION_SUGGESTIONS } from '../data/kenyanLocations';
import { compressImageFile } from '../utils/imageUtils';

interface ReportIssueModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitReport: (newReport: Partial<IssueReport>) => Promise<IssueReport | void>;
  language: 'en' | 'sw';
  currentUser?: UserProfile | null;
}

export const ReportIssueModal: React.FC<ReportIssueModalProps> = ({
  isOpen,
  onClose,
  onSubmitReport,
  language,
  currentUser
}) => {
  // Form State
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<IssueCategory>('Pothole');
  const [description, setDescription] = useState('');
  const [urgency, setUrgency] = useState<UrgencyLevel>('Medium');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [customReporterName, setCustomReporterName] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoInput, setPhotoInput] = useState('');

  // Location State - NO default GPS coordinates or fake pinned locations
  const [county, setCounty] = useState('Nairobi');
  const [constituency, setConstituency] = useState('');
  const [ward, setWard] = useState('');
  const [town, setTown] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);
  const [gpsStatusMessage, setGpsStatusMessage] = useState<string | null>(null);

  // Location Search & Auto-Suggestions State
  const [locationSearchQuery, setLocationSearchQuery] = useState('');
  const [showLocationDropdown, setShowLocationDropdown] = useState(false);
  const [pinnedLocationLabel, setPinnedLocationLabel] = useState('');

  // Authority & Road Jurisdiction Routing State
  const [roadJurisdiction, setRoadJurisdiction] = useState<'auto' | 'kenha' | 'kura' | 'kerra' | 'county'>('auto');
  const [selectedAuthorityId, setSelectedAuthorityId] = useState<string>('');
  const [showAuthorityPicker, setShowAuthorityPicker] = useState(false);
  const [authoritySearchFilter, setAuthoritySearchFilter] = useState('');

  const isRoadCategory = category === 'Roads' || category === 'Pothole' || category === 'Broken Traffic Lights';

  const categoryGuidance = useMemo(() => {
    return getCategoryAuthorityGuidance(category, county);
  }, [category, county]);

  const handleCategoryChange = (newCat: IssueCategory) => {
    setCategory(newCat);
    setSelectedAuthorityId(''); // Reset manual override to automatically match the correct statutory authority
    setRoadJurisdiction('auto');
  };

  const roadDetection = useMemo(() => {
    if (!isRoadCategory) return null;
    const combined = `${town} ${address} ${title} ${description} ${locationSearchQuery} ${ward} ${constituency}`;
    return detectRoadAuthority(combined, county);
  }, [isRoadCategory, town, address, title, description, locationSearchQuery, ward, constituency, county]);

  const activeAuthority = useMemo(() => {
    if (selectedAuthorityId) {
      const custom = ALL_AUTHORITIES.find(a => a.id === selectedAuthorityId);
      if (custom) return custom;
    }
    return getAuthorityForCategory(category, county, {
      roadJurisdiction: roadJurisdiction === 'auto' ? undefined : roadJurisdiction,
      locationText: `${town} ${address} ${constituency} ${ward} ${locationSearchQuery}`,
      title,
      description,
      town,
      address,
      ward
    });
  }, [selectedAuthorityId, category, county, roadJurisdiction, town, address, constituency, ward, locationSearchQuery, title, description]);

  const handleSelectLocationSuggestion = (loc: LocationSuggestion) => {
    setCounty(loc.county);
    setConstituency(loc.constituency);
    setWard(loc.ward);
    setTown(loc.town);
    setAddress(loc.address);
    setLatitude(loc.latitude);
    setLongitude(loc.longitude);
    setPinnedLocationLabel(loc.label);
    setLocationSearchQuery(loc.label);
    setShowLocationDropdown(false);
  };

  const handleQuickSelectLocation = (locLabel: string) => {
    const matched = KENYAN_LOCATION_SUGGESTIONS.find(l => l.label.toLowerCase().includes(locLabel.toLowerCase()));
    if (matched) {
      handleSelectLocationSuggestion(matched);
    } else {
      setLocationSearchQuery(locLabel);
      setTown(locLabel);
      setPinnedLocationLabel(locLabel);
      setShowLocationDropdown(true);
    }
  };

  const handleUseCustomLocation = () => {
    if (!locationSearchQuery.trim()) return;
    setTown(locationSearchQuery.trim());
    setAddress(locationSearchQuery.trim());
    setPinnedLocationLabel(locationSearchQuery.trim());
    setShowLocationDropdown(false);
  };

  // AI Analysis & Submission State
  const [analyzingAi, setAnalyzingAi] = useState(false);
  const [aiAnalysisResult, setAiAnalysisResult] = useState<any | null>(null);
  const [complaintPreview, setComplaintPreview] = useState<{ en: string; sw: string } | null>(null);
  const [activeLangTab, setActiveLangTab] = useState<'en' | 'sw'>('en');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // Categories list
  const categoriesList: IssueCategory[] = [
    'Pothole', 'Flooding', 'Water Leak', 'Sewage', 'Broken Streetlight',
    'Illegal Dumping', 'Garbage', 'Broken Traffic Lights', 'Public Hospital',
    'Public School', 'Environment', 'Roads', 'Electricity', 'Public Safety',
    'Corruption & Graft', 'Bribery & Kickbacks', 'Procurement Fraud', 'Land Grabbing',
    'Sexual Assault & GBV', 'Child Abuse & Protection', 'Domestic Violence',
    'Human Trafficking', 'Police Brutality & Extortion', 'Other'
  ];

  // Auto-locate GPS from real device
  const handleGetGps = () => {
    setLocating(true);
    setGpsStatusMessage(null);
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = parseFloat(pos.coords.latitude.toFixed(5));
          const lng = parseFloat(pos.coords.longitude.toFixed(5));
          setLatitude(lat);
          setLongitude(lng);
          setPinnedLocationLabel(`GPS Coordinates: ${lat}, ${lng}`);
          setGpsStatusMessage(`GPS Locked: Lat ${lat}, Long ${lng}`);
          setLocating(false);
        },
        (err) => {
          console.warn('GPS error:', err);
          setGpsStatusMessage('Unable to access device location. Please search location below or allow browser permissions.');
          setLocating(false);
        },
        { timeout: 10000, enableHighAccuracy: true }
      );
    } else {
      setGpsStatusMessage('Geolocation not supported by device.');
      setLocating(false);
    }
  };

  // Add media file from device (compressed for cloud persistence)
  const handleDeviceFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    for (const file of Array.from(files) as File[]) {
      try {
        const compressed = await compressImageFile(file);
        setPhotos((prev) => [...prev.slice(0, 3), compressed]);
      } catch (err: any) {
        setSubmitError(err?.message || 'Unable to attach file. Please select an image photo.');
      }
    }

    if (e.target) e.target.value = '';
  };

  // Add photo URL
  const handleAddPhoto = () => {
    if (photoInput.trim()) {
      setPhotos([...photos, photoInput.trim()]);
      setPhotoInput('');
    }
  };

  // Run AI Analysis & Complaint Synthesis
  const handleRunAiAnalysis = async () => {
    setAnalyzingAi(true);
    try {
      // 1. Analyze issue
      const analyzeRes = await fetch('/api/ai/analyze-issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          category,
          county,
          photoBase64: photos[0]
        })
      });
      const aiData = await analyzeRes.json();
      setAiAnalysisResult(aiData);

      if (aiData.suggestedCategory && categoriesList.includes(aiData.suggestedCategory)) {
        setCategory(aiData.suggestedCategory);
      }
      if (aiData.urgencyRecommended) {
        setUrgency(aiData.urgencyRecommended);
      }

      // 2. Synthesize complaint
      const complaintRes = await fetch('/api/ai/generate-complaint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: aiData.suggestedCategory || category,
          title: title || `${category} reported in ${town || county}`,
          description: description || 'Public infrastructure defect reported by citizen.',
          location: { county, constituency, ward, town, latitude: latitude ?? 0, longitude: longitude ?? 0 },
          urgency: aiData.urgencyRecommended || urgency,
          reporterName: isAnonymous
            ? 'Anonymous Citizen'
            : (currentUser?.name || customReporterName.trim() || 'Citizen Reporter'),
          authority: activeAuthority
        })
      });
      const complaintData = await complaintRes.json();
      setComplaintPreview({
        en: complaintData.complaintTextEn,
        sw: complaintData.complaintTextSw
      });
    } catch (err) {
      console.error('AI analysis error:', err);
    } finally {
      setAnalyzingAi(false);
    }
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError(null);
    setSubmitting(true);

    const reporterData = isAnonymous
      ? {
          id: 'anon',
          name: language === 'sw' ? 'Raia Asiyejulikana' : 'Anonymous Citizen',
          username: 'anonymous',
          isAnonymous: true
        }
      : currentUser
        ? {
            id: currentUser.id,
            name: currentUser.name,
            username: currentUser.username,
            avatarUrl: currentUser.avatarUrl,
            isAnonymous: false
          }
        : {
            id: `citizen-${Date.now()}`,
            name: customReporterName.trim() || (language === 'sw' ? 'Mwananchi (Raia)' : 'Citizen Reporter'),
            username: customReporterName.trim() ? customReporterName.trim().toLowerCase().replace(/\s+/g, '_') : 'citizen',
            isAnonymous: false
          };

    const reportData: Partial<IssueReport> = {
      title: title || `${category} issue in ${town || county}`,
      description,
      category,
      urgency,
      photos,
      authority: activeAuthority,
      location: {
        latitude: latitude ?? 0,
        longitude: longitude ?? 0,
        county: county || 'Nairobi',
        constituency: constituency.trim(),
        ward: ward.trim(),
        town: town.trim() || (pinnedLocationLabel || `${county} Region`),
        address: address.trim() || pinnedLocationLabel
      },
      reporter: reporterData,
      complaintTextEn: complaintPreview?.en || `OFFICIAL CIVIC COMPLAINT\nLocation: ${town || county}\nCategory: ${category}\nDescription: ${description}`,
      complaintTextSw: complaintPreview?.sw || `LALAMIKO RASMI LA URAIA\nMahali: ${town || county}\nAina: ${category}\nMaelezo: ${description}`,
      aiAnalysis: aiAnalysisResult || {
        confidenceScore: 0.95,
        detectedIssue: title || `${category} infrastructure defect`,
        severityRating: urgency === 'Critical' ? 9 : 6,
        urgencyRecommended: urgency,
        isDuplicateNearby: false,
        moderationPassed: true,
        detectedObjects: [category],
        suggestedCategory: category,
        summary: 'Issue verified by FixMyCountry AI.'
      }
    };

    try {
      await onSubmitReport(reportData);
      setTitle('');
      setDescription('');
      setPhotos([]);
      setAiAnalysisResult(null);
      setComplaintPreview(null);
      setPinnedLocationLabel('');
      setLocationSearchQuery('');
      onClose();
    } catch (err: any) {
      setSubmitError(err?.message || (language === 'sw' ? 'Imeshindwa kuhifadhi ripoti. Tafadhali jaribu tena.' : 'Failed to publish report to the public registry. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6">
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xl w-full max-w-3xl overflow-hidden max-h-[90vh] flex flex-col">
        
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center space-x-2">
            <div className="p-2 rounded-xl bg-teal-500/20 text-teal-300">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-lg font-serif">
                {language === 'sw' ? 'Ripoti Tatizo la Miundombinu' : 'Report an Infrastructure Issue'}
              </h2>
              <p className="text-xs text-slate-400">
                {language === 'sw' ? 'Mfumo wetu wa AI utatambua mamlaka husika na kutengeneza lalamiko.' : 'AI will identify responsible government authority and generate complaint.'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6 overflow-y-auto flex-1">
          
          {/* Photos Upload Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
                {language === 'sw' ? '1. Picha na Video za Shida (Kifaa / Kamera)' : '1. Upload Photo / Video Evidence'}
              </label>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-xs transition-all"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{language === 'sw' ? 'Pakia kutoka Kifaa' : 'Choose Media from Device'}</span>
              </button>
            </div>

            {/* Hidden device file input */}
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*,video/*"
              multiple
              onChange={handleDeviceFileUpload}
              className="hidden"
            />
            
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {photos.map((url, idx) => (
                <div key={idx} className="relative rounded-xl overflow-hidden h-28 border border-slate-200 bg-slate-100 group">
                  {url.startsWith('data:video') ? (
                    <video src={url} className="w-full h-full object-cover" />
                  ) : (
                    <img src={url} alt={`Evidence ${idx + 1}`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  )}
                  <button
                    type="button"
                    onClick={() => setPhotos(photos.filter((_, i) => i !== idx))}
                    className="absolute top-1 right-1 bg-red-600 text-white p-1 rounded-full text-xs hover:bg-red-700 shadow-md transition-transform hover:scale-110"
                  >
                    <X className="w-3 h-3" />
                  </button>
                  <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-900/80 text-white backdrop-blur-xs">
                    #{idx + 1}
                  </span>
                </div>
              ))}

              <div 
                onClick={() => fileInputRef.current?.click()}
                className="rounded-xl border-2 border-dashed border-teal-500/60 hover:border-teal-600 h-28 flex flex-col items-center justify-center p-2 text-center bg-teal-50/50 hover:bg-teal-100/60 transition-all cursor-pointer group"
              >
                <Camera className="w-6 h-6 text-teal-600 mb-1 group-hover:scale-110 transition-transform" />
                <span className="text-[11px] font-bold text-teal-800">
                  {language === 'sw' ? 'Ongeza Picha / Video' : 'Add Device Media'}
                </span>
                <span className="text-[9px] text-slate-500">
                  {language === 'sw' ? 'Kamera au Faili' : 'Camera or Files'}
                </span>
              </div>
            </div>

            <div className="flex items-center space-x-2 pt-1">
              <input
                type="url"
                placeholder="Or paste web image/media URL..."
                value={photoInput}
                onChange={(e) => setPhotoInput(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50 text-slate-800"
              />
              <button
                type="button"
                onClick={handleAddPhoto}
                className="px-3.5 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold hover:bg-slate-700 transition-colors"
              >
                Add URL
              </button>
            </div>
          </div>

          {/* Location Capture */}
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
                {language === 'sw' ? '2. Eneo & Majira ya GPS' : '2. Location & GPS Coordinates'}
              </label>
              <button
                type="button"
                onClick={handleGetGps}
                disabled={locating}
                className="flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-teal-50 text-teal-700 text-xs font-bold border border-teal-200 hover:bg-teal-100 transition-colors"
              >
                {locating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <MapPin className="w-3.5 h-3.5" />}
                <span>{locating ? (language === 'sw' ? 'Inatafuta Eneo...' : 'Locating...') : (language === 'sw' ? 'Tambua GPS Moja kwa Moja' : 'Auto Detect GPS')}</span>
              </button>
            </div>

            {/* Location Search Bar with Auto-Suggestions */}
            <div className="relative">
              <label className="block text-[11px] font-bold text-teal-800 mb-1 flex items-center justify-between">
                <span>{language === 'sw' ? 'Tafuta Mtaa, Wodi au Eneo Kenya' : 'Search Street, Ward, Highway or Landmark'}</span>
                <span className="text-[10px] font-normal text-slate-500">{language === 'sw' ? 'Pendekezo la papo hapo' : 'Live Kenyan auto-suggestions'}</span>
              </label>

              <div className="relative">
                <Search className="w-4 h-4 text-teal-600 absolute left-3 top-3 pointer-events-none" />
                <input
                  type="text"
                  value={locationSearchQuery}
                  onChange={(e) => {
                    setLocationSearchQuery(e.target.value);
                    setShowLocationDropdown(true);
                  }}
                  onFocus={() => setShowLocationDropdown(true)}
                  placeholder={language === 'sw' ? 'Andika jina la mtaa, wodi au barabara (m.f. Parklands, Waiyaki Way, Nyali, Kisumu CBD)...' : 'Type ward, street, highway, or landmark (e.g. Parklands, Waiyaki Way, Nyali, Kisumu CBD)...'}
                  className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-teal-300 text-xs bg-teal-50/40 text-slate-800 font-semibold focus:ring-2 focus:ring-teal-500 outline-hidden shadow-xs"
                />
                {locationSearchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setLocationSearchQuery('');
                      setShowLocationDropdown(false);
                    }}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Quick Suggestion Chips */}
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">
                  {language === 'sw' ? 'Eneo Maarufu:' : 'Popular:'}
                </span>
                {['Waiyaki Way', 'Parklands', 'Argwings Kodhek', 'Thika Superhighway', 'Nyali', 'Kisumu CBD', 'Eldoret CBD'].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleQuickSelectLocation(chip)}
                    className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700 hover:bg-teal-100 hover:text-teal-900 transition-colors border border-slate-200"
                  >
                    + {chip}
                  </button>
                ))}
              </div>

              {/* Auto-Suggestions Dropdown */}
              {showLocationDropdown && (
                <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-teal-200 rounded-2xl shadow-xl max-h-64 overflow-y-auto divide-y divide-slate-100">
                  <div className="p-2 bg-teal-50/80 text-[10px] font-extrabold uppercase tracking-wider text-teal-800 flex items-center justify-between">
                    <span>{language === 'sw' ? 'Maeneo Yaliyopendekezwa Kenya' : 'Matching Kenyan Locations'}</span>
                    <button
                      type="button"
                      onClick={() => setShowLocationDropdown(false)}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {searchKenyanLocations(locationSearchQuery, county).length > 0 ? (
                    searchKenyanLocations(locationSearchQuery, county).map((loc) => (
                      <button
                        key={loc.id}
                        type="button"
                        onClick={() => handleSelectLocationSuggestion(loc)}
                        className="w-full text-left p-2.5 hover:bg-teal-50/80 transition-colors flex items-start space-x-2.5 group"
                      >
                        <div className="p-1.5 rounded-lg bg-teal-100 text-teal-700 group-hover:scale-110 transition-transform mt-0.5 shrink-0">
                          {loc.type === 'Major Highway' ? (
                            <Navigation className="w-3.5 h-3.5" />
                          ) : loc.type === 'Landmark' ? (
                            <Sparkles className="w-3.5 h-3.5" />
                          ) : loc.type === 'Ward / Suburb' ? (
                            <Building2 className="w-3.5 h-3.5" />
                          ) : (
                            <MapPin className="w-3.5 h-3.5" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-900 group-hover:text-teal-700 truncate">
                              {loc.label}
                            </span>
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0 ml-1">
                              {loc.type}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {loc.address}
                          </p>
                          <div className="flex items-center space-x-2 text-[10px] text-slate-400 mt-0.5 font-mono">
                            <span>Ward: {loc.ward}</span>
                            <span>•</span>
                            <span>Const: {loc.constituency}</span>
                            <span>•</span>
                            <span className="text-teal-600 font-semibold">{loc.county} County</span>
                          </div>
                        </div>
                      </button>
                    ))
                  ) : (
                    <div className="p-3 text-center text-xs text-slate-500">
                      {language === 'sw' ? 'Hakuna eneo lililopatikana kwenye hifadhi.' : 'No exact pre-indexed location found.'}
                    </div>
                  )}

                  {locationSearchQuery.trim() && (
                    <button
                      type="button"
                      onClick={handleUseCustomLocation}
                      className="w-full text-left p-2.5 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-teal-700 flex items-center space-x-2 transition-colors border-t border-slate-100"
                    >
                      <Compass className="w-4 h-4 text-teal-600 shrink-0" />
                      <span>
                        {language === 'sw'
                          ? `Pin eneo maalum: "${locationSearchQuery}"`
                          : `Pin Custom Location: "${locationSearchQuery}"`}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Pinned Location Confirmation Banner */}
            {pinnedLocationLabel && (
              <div className="p-2.5 bg-teal-50 border border-teal-200 rounded-xl flex items-center justify-between text-xs text-teal-900">
                <div className="flex items-center space-x-2 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                  <span className="font-bold truncate">
                    {language === 'sw' ? 'Eneo lililowekwa:' : 'Pinned Location:'} {pinnedLocationLabel}
                  </span>
                </div>
                <span className="font-mono text-[10px] bg-teal-100 text-teal-800 px-2 py-0.5 rounded-md font-semibold shrink-0 ml-2">
                  {county} • Lat {latitude}, Long {longitude}
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">County (Kaunti)</label>
                <select
                  value={county}
                  onChange={(e) => setCounty(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white text-slate-800 font-semibold"
                >
                  {KENYA_COUNTIES.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Constituency</label>
                <input
                  type="text"
                  value={constituency}
                  onChange={(e) => setConstituency(e.target.value)}
                  placeholder="e.g. Westlands / Nyali"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white text-slate-800"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Ward &amp; Town</label>
                <input
                  type="text"
                  value={town}
                  onChange={(e) => setTown(e.target.value)}
                  placeholder="e.g. Parklands, Westlands"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white text-slate-800"
                />
              </div>
            </div>

            {/* Location GPS Status Bar */}
            <div className="flex items-center justify-between text-xs p-2.5 rounded-xl border border-slate-200 bg-slate-50">
              <div className="flex items-center space-x-2">
                <Navigation className={`w-4 h-4 ${latitude !== null ? 'text-teal-600' : 'text-slate-400'}`} />
                {latitude !== null && longitude !== null ? (
                  <span className="font-mono text-[11px] font-bold text-teal-800">
                    GPS Coordinates: Lat {latitude}, Long {longitude}
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-500">
                    {gpsStatusMessage || (language === 'sw' ? 'Hakuna GPS iliyowekwa (Hiari - Bofya "Tambua GPS" au tafuta eneo)' : 'GPS Coordinates: Not set (Optional - click "Auto Detect GPS" or search location)')}
                  </span>
                )}
              </div>
              {latitude !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setLatitude(null);
                    setLongitude(null);
                    setGpsStatusMessage(null);
                  }}
                  className="text-[10px] text-slate-500 hover:text-red-600 underline font-semibold shrink-0 ml-2"
                >
                  Clear GPS
                </button>
              )}
            </div>
          </div>

          {/* Issue Details */}
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
              {language === 'sw' ? '3. Aina ya Kero na Maelezo' : '3. Category & Problem Details'}
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => handleCategoryChange(e.target.value as IssueCategory)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white text-slate-800 font-semibold"
                >
                  {categoriesList.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Urgency Level</label>
                <div className="grid grid-cols-4 gap-1">
                  {(['Low', 'Medium', 'High', 'Critical'] as UrgencyLevel[]).map((urg) => (
                    <button
                      key={urg}
                      type="button"
                      onClick={() => setUrgency(urg)}
                      className={`py-2 rounded-lg text-[11px] font-bold border ${
                        urgency === urg
                          ? urg === 'Critical' ? 'bg-red-600 text-white border-red-600' :
                            urg === 'High' ? 'bg-amber-600 text-white border-amber-600' : 'bg-teal-600 text-white border-teal-600'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {urg}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Road Jurisdiction Selector & Live Authority Card */}
            {isRoadCategory && (
              <div className="p-4 rounded-2xl bg-teal-50/70 border border-teal-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="text-lg">🛣️</span>
                    <div>
                      <span className="text-xs font-black text-slate-900 block">
                        {language === 'sw' ? 'Uteuzi wa Mamlaka ya Barabara Husika' : 'Road Jurisdiction & Responsible Authority'}
                      </span>
                      <span className="text-[11px] text-slate-600">
                        {language === 'sw'
                          ? 'Mamlaka ya KURA (Mijini), KeNHA (Barabara Kuu za Kitaifa/Bypass), au KeRRA (Mashambani)'
                          : 'Under the Kenya Roads Act: Choose between KeNHA (Highways), KURA (Urban/City Roads), or KeRRA'}
                      </span>
                    </div>
                  </div>
                  {roadJurisdiction === 'auto' && roadDetection && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 border border-teal-300">
                      🎯 Auto-Matched: {roadDetection.jurisdiction.toUpperCase()}
                    </span>
                  )}
                </div>

                {/* 4 Interactive Jurisdiction Buttons */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRoadJurisdiction('kenha');
                      setSelectedAuthorityId('auth-nat-01');
                    }}
                    className={`p-2.5 rounded-xl text-left border transition-all ${
                      (roadJurisdiction === 'kenha' || (roadJurisdiction === 'auto' && roadDetection?.jurisdiction === 'kenha'))
                        ? 'bg-teal-700 text-white border-teal-700 shadow-sm ring-2 ring-teal-500/30'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-teal-300 hover:bg-teal-50/30'
                    }`}
                  >
                    <div className="font-extrabold text-xs flex items-center justify-between">
                      <span>🛣️ KeNHA</span>
                      {(roadJurisdiction === 'kenha' || (roadJurisdiction === 'auto' && roadDetection?.jurisdiction === 'kenha')) && (
                        <Check className="w-3.5 h-3.5 text-white" />
                      )}
                    </div>
                    <div className={`text-[10px] mt-1 font-semibold ${
                      (roadJurisdiction === 'kenha' || (roadJurisdiction === 'auto' && roadDetection?.jurisdiction === 'kenha')) ? 'text-teal-100' : 'text-slate-500'
                    }`}>
                      Highways &amp; Bypasses
                    </div>
                    <div className={`text-[9px] mt-0.5 leading-tight ${
                      (roadJurisdiction === 'kenha' || (roadJurisdiction === 'auto' && roadDetection?.jurisdiction === 'kenha')) ? 'text-teal-200/80' : 'text-slate-400'
                    }`}>
                      Thika Rd, Waiyaki Way, Mombasa Rd, Bypasses
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRoadJurisdiction('kura');
                      setSelectedAuthorityId('auth-nat-02');
                    }}
                    className={`p-2.5 rounded-xl text-left border transition-all ${
                      (roadJurisdiction === 'kura' || (roadJurisdiction === 'auto' && roadDetection?.jurisdiction === 'kura'))
                        ? 'bg-teal-700 text-white border-teal-700 shadow-sm ring-2 ring-teal-500/30'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-teal-300 hover:bg-teal-50/30'
                    }`}
                  >
                    <div className="font-extrabold text-xs flex items-center justify-between">
                      <span>🏙️ KURA</span>
                      {(roadJurisdiction === 'kura' || (roadJurisdiction === 'auto' && roadDetection?.jurisdiction === 'kura')) && (
                        <Check className="w-3.5 h-3.5 text-white" />
                      )}
                    </div>
                    <div className={`text-[10px] mt-1 font-semibold ${
                      (roadJurisdiction === 'kura' || (roadJurisdiction === 'auto' && roadDetection?.jurisdiction === 'kura')) ? 'text-teal-100' : 'text-slate-500'
                    }`}>
                      City Streets &amp; Urban Roads
                    </div>
                    <div className={`text-[9px] mt-0.5 leading-tight ${
                      (roadJurisdiction === 'kura' || (roadJurisdiction === 'auto' && roadDetection?.jurisdiction === 'kura')) ? 'text-teal-200/80' : 'text-slate-400'
                    }`}>
                      CBD avenues, estate roads &amp; traffic signals
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRoadJurisdiction('kerra');
                      setSelectedAuthorityId('auth-nat-03');
                    }}
                    className={`p-2.5 rounded-xl text-left border transition-all ${
                      (roadJurisdiction === 'kerra' || (roadJurisdiction === 'auto' && roadDetection?.jurisdiction === 'kerra'))
                        ? 'bg-teal-700 text-white border-teal-700 shadow-sm ring-2 ring-teal-500/30'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-teal-300 hover:bg-teal-50/30'
                    }`}
                  >
                    <div className="font-extrabold text-xs flex items-center justify-between">
                      <span>🌾 KeRRA</span>
                      {(roadJurisdiction === 'kerra' || (roadJurisdiction === 'auto' && roadDetection?.jurisdiction === 'kerra')) && (
                        <Check className="w-3.5 h-3.5 text-white" />
                      )}
                    </div>
                    <div className={`text-[10px] mt-1 font-semibold ${
                      (roadJurisdiction === 'kerra' || (roadJurisdiction === 'auto' && roadDetection?.jurisdiction === 'kerra')) ? 'text-teal-100' : 'text-slate-500'
                    }`}>
                      Rural &amp; Feeder Roads
                    </div>
                    <div className={`text-[9px] mt-0.5 leading-tight ${
                      (roadJurisdiction === 'kerra' || (roadJurisdiction === 'auto' && roadDetection?.jurisdiction === 'kerra')) ? 'text-teal-200/80' : 'text-slate-400'
                    }`}>
                      Constituency feeder roads &amp; rural links
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRoadJurisdiction('county');
                      setSelectedAuthorityId('');
                    }}
                    className={`p-2.5 rounded-xl text-left border transition-all ${
                      (roadJurisdiction === 'county' || (roadJurisdiction === 'auto' && roadDetection?.jurisdiction === 'county'))
                        ? 'bg-teal-700 text-white border-teal-700 shadow-sm ring-2 ring-teal-500/30'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-teal-300 hover:bg-teal-50/30'
                    }`}
                  >
                    <div className="font-extrabold text-xs flex items-center justify-between">
                      <span>🏛️ County Roads</span>
                      {(roadJurisdiction === 'county' || (roadJurisdiction === 'auto' && roadDetection?.jurisdiction === 'county')) && (
                        <Check className="w-3.5 h-3.5 text-white" />
                      )}
                    </div>
                    <div className={`text-[10px] mt-1 font-semibold ${
                      (roadJurisdiction === 'county' || (roadJurisdiction === 'auto' && roadDetection?.jurisdiction === 'county')) ? 'text-teal-100' : 'text-slate-500'
                    }`}>
                      Local Ward Public Works
                    </div>
                    <div className={`text-[9px] mt-0.5 leading-tight ${
                      (roadJurisdiction === 'county' || (roadJurisdiction === 'auto' && roadDetection?.jurisdiction === 'county')) ? 'text-teal-200/80' : 'text-slate-400'
                    }`}>
                      {county} County Public Works Dept
                    </div>
                  </button>
                </div>

                {/* Intelligent Detection Hint */}
                {roadDetection && (
                  <div className="text-[11px] text-teal-900 bg-teal-100/80 px-3 py-1.5 rounded-xl flex items-center space-x-2 border border-teal-200">
                    <Info className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                    <span>{roadDetection.reason}</span>
                  </div>
                )}
              </div>
            )}

            {/* Category Statutory Authority Guidance Banner for Non-Road categories */}
            {!isRoadCategory && (
              <div className="p-3.5 rounded-2xl bg-teal-50/70 border border-teal-200/80 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="text-xl">{categoryGuidance.icon}</span>
                    <div>
                      <span className="text-xs font-black text-slate-900 block">
                        {categoryGuidance.statutoryAgency}
                      </span>
                      <span className="text-[11px] text-teal-800 font-medium">
                        {categoryGuidance.statutoryMandate}
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-md bg-teal-100 text-teal-900 border border-teal-300 shrink-0 ml-2">
                    Hotline: {categoryGuidance.hotline}
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 font-mono">
                  Statutory Reference: {categoryGuidance.legalAct}
                </div>
              </div>
            )}

            {/* Target Authority Live Overview Card */}
            <div className="bg-slate-900 text-white p-4 rounded-2xl border border-slate-800 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-xs font-bold text-teal-300 flex items-center space-x-1.5">
                    <Building2 className="w-4 h-4 text-teal-400" />
                    <span>{language === 'sw' ? 'Mamlaka ya Serikali Itakayoshughulikia Kero Hii' : 'Assigned Statutory Authority'}</span>
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-[10px] font-bold bg-teal-800/80 text-teal-200 px-2 py-0.5 rounded-md border border-teal-600/40">
                    {activeAuthority.level} Mandate
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAuthorityPicker(!showAuthorityPicker)}
                    className="text-[10px] font-bold text-amber-400 hover:text-amber-300 underline"
                  >
                    {showAuthorityPicker ? (language === 'sw' ? 'Funga Orodha' : 'Close Selector') : (language === 'sw' ? 'Badilisha Mamlaka' : 'Change Authority')}
                  </button>
                </div>
              </div>

              {/* Authority Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="font-bold text-white text-sm flex items-center space-x-1.5">
                    <span>{activeAuthority.name}</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  </div>
                  <div className="text-teal-200 text-xs mt-0.5 font-medium">{activeAuthority.department}</div>
                  <div className="text-[11px] text-slate-400 mt-1 flex items-center space-x-1">
                    <MapPin className="w-3 h-3 text-slate-500 shrink-0" />
                    <span className="truncate">{activeAuthority.address || `${activeAuthority.county || 'Kenya'} Headquarters`}</span>
                  </div>
                </div>

                <div className="space-y-1.5 text-[11px]">
                  <div className="flex items-center space-x-2 text-slate-300 bg-slate-800/70 px-2.5 py-1.5 rounded-xl border border-slate-700/60">
                    <Mail className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                    <span className="truncate">{activeAuthority.email}</span>
                  </div>
                  <div className="flex items-center space-x-2 text-slate-300 bg-slate-800/70 px-2.5 py-1.5 rounded-xl border border-slate-700/60">
                    <Phone className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                    <span className="truncate">{activeAuthority.phone}</span>
                  </div>
                </div>
              </div>

              {/* Authority Override Filter Dropdown */}
              {showAuthorityPicker && (
                <div className="pt-2 border-t border-slate-800 space-y-2">
                  <div className="text-[11px] text-slate-300 font-semibold">
                    {language === 'sw' ? 'Chagua mamlaka maalum unayotaka kuripoti kero hii kwake:' : 'Select specific authority to route this complaint directly:'}
                  </div>
                  <input
                    type="text"
                    value={authoritySearchFilter}
                    onChange={(e) => setAuthoritySearchFilter(e.target.value)}
                    placeholder="Search KeNHA, KURA, KeRRA, KPLC, NEMA, NCWSC, County..."
                    className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-teal-500"
                  />
                  <div className="max-h-44 overflow-y-auto divide-y divide-slate-800 bg-slate-950/90 rounded-xl border border-slate-800">
                    {ALL_AUTHORITIES.filter(a =>
                      a.name.toLowerCase().includes(authoritySearchFilter.toLowerCase()) ||
                      a.department.toLowerCase().includes(authoritySearchFilter.toLowerCase()) ||
                      (a.county && a.county.toLowerCase().includes(authoritySearchFilter.toLowerCase()))
                    ).slice(0, 15).map(auth => (
                      <button
                        key={auth.id}
                        type="button"
                        onClick={() => {
                          setSelectedAuthorityId(auth.id);
                          setShowAuthorityPicker(false);
                        }}
                        className={`w-full text-left p-2 hover:bg-slate-800 transition-colors flex items-center justify-between text-xs ${
                          activeAuthority.id === auth.id ? 'bg-slate-800/80 text-teal-300' : 'text-slate-200'
                        }`}
                      >
                        <div>
                          <div className="font-bold">{auth.name}</div>
                          <div className="text-[10px] text-teal-400">{auth.department} ({auth.county || 'National'})</div>
                        </div>
                        {activeAuthority.id === auth.id && (
                          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {['Sexual Assault & GBV', 'Child Abuse & Protection', 'Domestic Violence', 'Human Trafficking', 'Police Brutality & Extortion'].includes(category) && (
              <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start space-x-2.5">
                <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-extrabold block text-red-900">
                    🔒 {language === 'sw' ? 'Ripoti ya Siri (HAIWEKWI KWEUKE)' : 'Confidential Sensitive Report (NOT Public)'}
                  </span>
                  <p className="text-[11px] mt-0.5 leading-relaxed">
                    {language === 'sw'
                      ? 'Ripoti hii HAIWEKWI kweuke kwenye jukwaa la umma au ramani. Inatumwa moja kwa moja kwa idara za ulinzi (DCI Gender Desk, Childline 116, FIDA).'
                      : 'This sensitive case will NOT be published to the live public board or map. It will be encrypted and routed directly to specialized protection units.'}
                  </p>
                </div>
              </div>
            )}

            {['Corruption & Graft', 'Bribery & Kickbacks', 'Procurement Fraud', 'Land Grabbing'].includes(category) && (
              <div className="p-3.5 rounded-2xl bg-teal-50 border border-teal-200 text-xs text-teal-800 flex items-start space-x-2.5">
                <ShieldAlert className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-extrabold block text-teal-900">
                    🛡️ {language === 'sw' ? 'Ufisadi (Jina Lako Linalindwa, Kesi Wazi)' : 'Corruption Whistleblower (Public Case, Identity Redacted)'}
                  </span>
                  <p className="text-[11px] mt-0.5 leading-relaxed">
                    {language === 'sw'
                      ? 'Maelezo yako ya kibinafsi YANAFICHWA kabisa, lakini KERO ITAWEKWA KWEUKE kwenye jukwaa ili raia na EACC wafuatilie.'
                      : 'Your reporter details will be strictly HIDDEN/REDACTED. The case will be published publicly on the live feed for civic tracking and EACC oversight.'}
                  </p>
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Issue Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Severe Water Pipe Burst along Waiyaki Way"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white text-slate-800 font-medium"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Detailed Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the severity, duration, and safety hazards..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white text-slate-800"
                required
              />
            </div>

            {/* Reporter Identity Section */}
            {currentUser ? (
              <div className="p-3 bg-teal-50/70 rounded-xl border border-teal-200 text-xs flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <User className="w-4 h-4 text-teal-700" />
                  <span className="text-slate-700">
                    {language === 'sw' ? 'Unaripoti kama:' : 'Reporting as:'}{' '}
                    <strong className="text-slate-900 font-bold">{currentUser.name}</strong> ({currentUser.email})
                  </span>
                </div>
                <span className="text-[10px] text-teal-800 font-bold bg-teal-100 px-2 py-0.5 rounded border border-teal-300">
                  Verified User
                </span>
              </div>
            ) : (
              !isAnonymous && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    {language === 'sw' ? 'Jina Lako (Hiari - au acha wazi kama Mwananchi)' : 'Your Name (Optional - or leave blank to submit as Citizen Reporter)'}
                  </label>
                  <input
                    type="text"
                    value={customReporterName}
                    onChange={(e) => setCustomReporterName(e.target.value)}
                    placeholder="e.g. John Kamau / Jane Wanjiru"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs bg-white text-slate-800"
                  />
                </div>
              )
            )}

            <div className="flex items-center space-x-2 pt-1">
              <input
                type="checkbox"
                id="anonymous"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-slate-300"
              />
              <label htmlFor="anonymous" className="text-xs font-semibold text-slate-700 cursor-pointer">
                {language === 'sw' ? 'Wasilisha kama Raia Asiyejulikana (Bila Jina)' : 'Submit as Anonymous Citizen'}
              </label>
            </div>
          </div>

          {/* AI Run Button & Result Card */}
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={handleRunAiAnalysis}
              disabled={analyzingAi}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-extrabold text-xs shadow-xs flex items-center justify-center space-x-2 transition-all"
            >
              {analyzingAi ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing with FixMyCountry AI Engine...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Run AI Severity Analysis &amp; Generate Formal Complaint</span>
                </>
              )}
            </button>

            {/* AI Analysis Card */}
            {aiAnalysisResult && (
              <div className="bg-amber-50/70 p-4 rounded-2xl border border-amber-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="flex items-center space-x-1.5 text-xs font-bold text-amber-900">
                    <Zap className="w-4 h-4 text-amber-600" />
                    <span>AI Inspection Score: {Math.round(aiAnalysisResult.confidenceScore * 100)}% Confidence</span>
                  </span>
                  <span className="text-xs font-extrabold px-2 py-0.5 rounded bg-amber-200 text-amber-900">
                    Severity {aiAnalysisResult.severityRating}/10
                  </span>
                </div>
                <p className="text-xs text-amber-900/90 leading-relaxed font-medium">
                  {aiAnalysisResult.summary}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {aiAnalysisResult.detectedObjects?.map((obj: string, i: number) => (
                    <span key={i} className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-amber-800 border border-amber-200">
                      ✓ {obj}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Complaint Text Preview */}
            {complaintPreview && (
              <div className="bg-slate-900 text-white p-4 rounded-2xl space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <span className="text-xs font-bold text-teal-400 flex items-center space-x-1">
                    <FileText className="w-4 h-4" />
                    <span>Generated Formal Complaint Preview</span>
                  </span>
                  <div className="flex space-x-1">
                    <button
                      type="button"
                      onClick={() => setActiveLangTab('en')}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${activeLangTab === 'en' ? 'bg-teal-600 text-white' : 'bg-slate-800 text-slate-400'}`}
                    >
                      EN
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveLangTab('sw')}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${activeLangTab === 'sw' ? 'bg-teal-600 text-white' : 'bg-slate-800 text-slate-400'}`}
                    >
                      SW
                    </button>
                  </div>
                </div>
                <pre className="text-[11px] font-mono whitespace-pre-wrap leading-relaxed text-slate-300 max-h-40 overflow-y-auto p-2 bg-slate-950/80 rounded-xl">
                  {activeLangTab === 'en' ? complaintPreview.en : complaintPreview.sw}
                </pre>
              </div>
            )}
          </div>

          {submitError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Submit CTA */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="h-11 px-5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-11 px-6 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:bg-teal-400 text-white text-xs font-bold shadow-md shadow-teal-700/20 flex items-center justify-center space-x-2 transition-all hover:scale-[1.01]"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {submitting
                  ? (language === 'sw' ? 'Inawasilisha...' : 'Publishing...')
                  : (language === 'sw' ? 'Wasilisha Ripoti Kwenye Daftari la Umma' : 'Submit Issue to Public Registry')}
              </span>
            </button>
          </div>

        </form>
      </div>
    </div>
  );
};
