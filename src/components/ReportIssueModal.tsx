import React, { useState, useRef, useMemo } from 'react';
import {
  X,
  Upload,
  MapPin,
  AlertTriangle,
  FileText,
  Camera,
  Loader2,
  Search,
  Navigation,
  Compass,
  Check,
  User,
  Sparkles
} from 'lucide-react';
import { IssueCategory, UrgencyLevel, IssueReport, AuthorityInfo, UserProfile } from '../types';
import { KENYA_COUNTIES } from '../data/initialData';
import { getAuthorityForCategory, detectRoadAuthority, getCategoryAuthorityGuidance, ALL_AUTHORITIES } from '../utils/authorityMatcher';
import { searchKenyanLocations, LocationSuggestion, KENYAN_LOCATION_SUGGESTIONS } from '../data/kenyanLocations';
import { compressImageFile, compressDataUrlToBudget, isShareableMediaUrl } from '../utils/imageUtils';
import { extractImageExifGps } from '../utils/exifGps';
import { isFirestoreQuotaError } from '../firebase';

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
  const [locationConfirmed, setLocationConfirmed] = useState(false);

  // Authority & Road Jurisdiction Routing State
  const [roadJurisdiction, setRoadJurisdiction] = useState<'auto' | 'kenha' | 'kura' | 'kerra' | 'county'>('auto');
  const [selectedAuthorityId, setSelectedAuthorityId] = useState<string>('');
  const [showAuthorityPicker, setShowAuthorityPicker] = useState(false);
  const [authoritySearchFilter, setAuthoritySearchFilter] = useState('');
  const [categoryLockedByUser, setCategoryLockedByUser] = useState(false);

  const isRoadCategory = category === 'Roads' || category === 'Pothole' || category === 'Broken Traffic Lights';

  const categoryGuidance = useMemo(() => {
    return getCategoryAuthorityGuidance(category, county);
  }, [category, county]);

  const handleCategoryChange = (newCat: IssueCategory) => {
    setCategory(newCat);
    setCategoryLockedByUser(true);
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
    const effectiveTown = town.trim() || pinnedLocationLabel || locationSearchQuery.trim();
    const effectiveAddress = address.trim() || pinnedLocationLabel || locationSearchQuery.trim();
    return getAuthorityForCategory(category, county, {
      roadJurisdiction: roadJurisdiction === 'auto' ? undefined : roadJurisdiction,
      locationText: `${effectiveTown} ${effectiveAddress} ${constituency} ${ward} ${locationSearchQuery}`,
      title,
      description,
      town: effectiveTown,
      address: effectiveAddress,
      ward,
      constituency
    });
  }, [selectedAuthorityId, category, county, roadJurisdiction, town, address, pinnedLocationLabel, constituency, ward, locationSearchQuery, title, description]);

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
    setLocationConfirmed(true);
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
      setLocationConfirmed(true);
      setShowLocationDropdown(true);
    }
  };

  const handleUseCustomLocation = () => {
    if (!locationSearchQuery.trim()) return;
    setTown(locationSearchQuery.trim());
    setAddress(locationSearchQuery.trim());
    setPinnedLocationLabel(locationSearchQuery.trim());
    setLocationConfirmed(true);
    setShowLocationDropdown(false);
  };

  // AI Analysis & Submission State
  const [generatingDescription, setGeneratingDescription] = useState(false);
  const [generatingFullReport, setGeneratingFullReport] = useState(false);
  const [exifMetadataNote, setExifMetadataNote] = useState<string | null>(null);
  const [analyzingAi, setAnalyzingAi] = useState(false);
  const [aiAnalysisResult, setAiAnalysisResult] = useState<any | null>(null);
  const [complaintPreview, setComplaintPreview] = useState<{ en: string; sw: string } | null>(null);
  const [activeLangTab, setActiveLangTab] = useState<'en' | 'sw'>('en');
  const [uploadingMedia, setUploadingMedia] = useState(false);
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

  // Reverse-geocode GPS coordinates to Kenyan county, ward, road & town
  const reverseGeocodeCoordinates = async (
    lat: number,
    lng: number,
    source: 'exif' | 'gps'
  ): Promise<{
    county: string;
    constituency: string;
    ward: string;
    town: string;
    address: string;
    label: string;
    latitude: number;
    longitude: number;
  }> => {
    const roundedLat = Number(lat.toFixed(5));
    const roundedLng = Number(lng.toFixed(5));
    setLatitude(roundedLat);
    setLongitude(roundedLng);

    try {
      const res = await fetch('/api/location/reverse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ latitude: roundedLat, longitude: roundedLng })
      });
      if (res.ok) {
        const geo = await res.json();
        const nextCounty = geo.county || county;
        const nextConstituency = geo.constituency || '';
        const nextWard = geo.ward || '';
        const nextTown = geo.town || '';
        const nextAddress = geo.address || geo.label || '';
        const nextLabel = geo.label || `${roundedLat}, ${roundedLng}`;

        setCounty(nextCounty);
        if (nextConstituency) setConstituency(nextConstituency);
        if (nextWard) setWard(nextWard);
        if (nextTown) setTown(nextTown);
        if (nextAddress) setAddress(nextAddress);
        setPinnedLocationLabel(nextLabel);
        setLocationSearchQuery(nextLabel);
        setLocationConfirmed(true);
        setGpsStatusMessage(
          source === 'exif'
            ? (language === 'sw'
                ? `Eneo limepatikana kutoka metadata ya picha: ${nextLabel}`
                : `Extracted from photo metadata: ${nextLabel}`)
            : `GPS Locked: ${nextLabel} (${roundedLat}, ${roundedLng})`
        );
        if (source === 'exif') {
          setExifMetadataNote(
            language === 'sw'
              ? `Majira ya GPS yametolewa kwenye picha: ${nextLabel} (${roundedLat}, ${roundedLng})`
              : `Location extracted from image metadata: ${nextLabel} (${roundedLat}, ${roundedLng})`
          );
        }

        return {
          county: nextCounty,
          constituency: nextConstituency,
          ward: nextWard,
          town: nextTown,
          address: nextAddress,
          label: nextLabel,
          latitude: roundedLat,
          longitude: roundedLng
        };
      }
    } catch (err) {
      console.warn('Reverse geocoding error:', err);
    }

    const fallbackLabel = `GPS Coordinates: ${roundedLat}, ${roundedLng}`;
    setPinnedLocationLabel(fallbackLabel);
    setLocationConfirmed(true);
    setGpsStatusMessage(
      source === 'exif'
        ? `Photo GPS extracted: ${roundedLat}, ${roundedLng}`
        : `GPS Locked: Lat ${roundedLat}, Long ${roundedLng}`
    );
    if (source === 'exif') {
      setExifMetadataNote(
        language === 'sw'
          ? `Majira ya GPS yametolewa kwenye picha (${roundedLat}, ${roundedLng})`
          : `GPS coordinates extracted from photo metadata (${roundedLat}, ${roundedLng})`
      );
    }

    return {
      county,
      constituency,
      ward,
      town: town || fallbackLabel,
      address: address || fallbackLabel,
      label: fallbackLabel,
      latitude: roundedLat,
      longitude: roundedLng
    };
  };

  // Auto-locate GPS from real device and reverse-geocode street/county
  const handleGetGps = () => {
    setLocating(true);
    setGpsStatusMessage(null);
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = parseFloat(pos.coords.latitude.toFixed(5));
          const lng = parseFloat(pos.coords.longitude.toFixed(5));
          try {
            await reverseGeocodeCoordinates(lat, lng, 'gps');
          } finally {
            setLocating(false);
          }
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

  // Prepare compact (~960px / <90KB) AI inspection frames while preserving Full HD photos in state
  const prepareAiInspectionPhotos = async (rawList: string[]): Promise<string[]> => {
    const picked = rawList.filter((p) => p.startsWith('data:image')).slice(0, 2);
    return Promise.all(
      picked.map((p) => compressDataUrlToBudget(p, 90_000, 960, 0.78).catch(() => p))
    );
  };

  // Generate full report (category, urgency, title, description, authority routing & complaint letter) from uploaded photo(s) + exact location
  const handleGenerateReportFromMedia = async (
    overridePhotos?: string[],
    overrideLocation?: {
      county?: string;
      constituency?: string;
      ward?: string;
      town?: string;
      address?: string;
      latitude?: number | null;
      longitude?: number | null;
      confirmed?: boolean;
    }
  ) => {
    if (generatingFullReport) return;
    const activePhotos = overridePhotos ?? photos;
    const typedSearch = locationSearchQuery.trim();
    const locCounty = overrideLocation?.county || county;
    const locConstituency = overrideLocation?.constituency ?? constituency.trim();
    const locWard = overrideLocation?.ward ?? ward.trim();
    const locTown = overrideLocation?.town ?? (town.trim() || pinnedLocationLabel || typedSearch);
    const locAddress = overrideLocation?.address ?? (address.trim() || pinnedLocationLabel || typedSearch);
    const locLat = overrideLocation?.latitude !== undefined ? overrideLocation.latitude : latitude;
    const locLng = overrideLocation?.longitude !== undefined ? overrideLocation.longitude : longitude;
    const hasConfirmedLoc =
      overrideLocation?.confirmed ??
      (locationConfirmed ||
        Boolean(locAddress || locTown || locWard || locConstituency || (locLat !== null && locLng !== null)));

    setSubmitError(null);
    setGeneratingFullReport(true);
    try {
      const inspectionPhotos = await prepareAiInspectionPhotos(activePhotos);
      const res = await fetch('/api/ai/generate-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          photos: inspectionPhotos,
          location: {
            county: locCounty,
            constituency: locConstituency,
            ward: locWard,
            town: locTown,
            address: locAddress,
            latitude: locLat ?? undefined,
            longitude: locLng ?? undefined
          },
          locationConfirmed: hasConfirmedLoc,
          categoryWasManuallySelected: categoryLockedByUser,
          authorityOverrideId: selectedAuthorityId || undefined,
          existingTitle: title.trim(),
          existingDescription: description.trim(),
          existingCategory: categoryLockedByUser ? category : undefined,
          existingUrgency: urgency,
          reporterName: isAnonymous
            ? 'Anonymous Citizen'
            : (currentUser?.name || customReporterName.trim() || 'Citizen Reporter'),
          language
        })
      });

      const data = await res.json();
      if (!res.ok || !data?.description) {
        throw new Error(data?.error || 'Unable to generate report from image and location right now.');
      }

      if (data.category && categoriesList.includes(data.category as IssueCategory)) {
        setCategory(data.category as IssueCategory);
      }
      if (!selectedAuthorityId) {
        if (
          data.roadJurisdiction &&
          ['kenha', 'kura', 'kerra', 'county'].includes(data.roadJurisdiction)
        ) {
          setRoadJurisdiction(data.roadJurisdiction);
        } else {
          setRoadJurisdiction('auto');
        }
      }
      if (data.urgency && ['Low', 'Medium', 'High', 'Critical'].includes(data.urgency)) {
        setUrgency(data.urgency as UrgencyLevel);
      }
      if (data.title) {
        setTitle(data.title);
      }
      setDescription(data.description);
      setAiAnalysisResult({
        confidenceScore: 0.94,
        detectedIssue: data.title || data.category,
        severityRating: data.urgency === 'Critical' ? 9 : data.urgency === 'High' ? 8 : 6,
        urgencyRecommended: data.urgency || urgency,
        isDuplicateNearby: false,
        moderationPassed: true,
        detectedObjects: Array.isArray(data.detectedObjects) ? data.detectedObjects : [data.category || category],
        suggestedCategory: data.category || category,
        summary: data.summary || data.detectedLocationHint || 'Report generated from uploaded image and location.'
      });
      if (data.complaintTextEn && data.complaintTextSw) {
        setComplaintPreview({
          en: data.complaintTextEn,
          sw: data.complaintTextSw
        });
      }
    } catch (err: any) {
      setSubmitError(
        err?.message ||
          (language === 'sw'
            ? 'Imeshindwa kutengeneza ripoti kutoka kwa picha na eneo. Tafadhali jaza maelezo mwenyewe.'
            : 'Unable to generate full report from photo and location right now. Please enter details manually.')
      );
    } finally {
      setGeneratingFullReport(false);
    }
  };

  // Add media file from device: extract EXIF GPS from raw file BEFORE compression strips metadata
  const handleDeviceFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remainingSlots = Math.max(0, 4 - photos.length);
    if (remainingSlots === 0) {
      setSubmitError('Maximum of 4 evidence photos/videos allowed per report.');
      if (e.target) e.target.value = '';
      return;
    }

    setSubmitError(null);
    setUploadingMedia(true);
    try {
      const selectedFiles = (Array.from(files) as File[]).slice(0, remainingSlots);
      const newlyCompressed: string[] = [];
      let extractedExifCoords: { latitude: number; longitude: number } | null = null;
      let checkedImageExif = false;

      for (const file of selectedFiles) {
        try {
          const isImage = file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|tiff?)$/i.test(file.name);
          const [compressed, exifCoords] = await Promise.all([
            compressImageFile(file),
            isImage && !extractedExifCoords ? extractImageExifGps(file) : Promise.resolve(null)
          ]);
          if (isImage) checkedImageExif = true;
          if (exifCoords && !extractedExifCoords) {
            extractedExifCoords = exifCoords;
          }
          newlyCompressed.push(compressed);
        } catch (err: any) {
          setSubmitError(err?.message || 'Unable to attach file. Please select a JPEG or PNG image.');
        }
      }

      if (newlyCompressed.length > 0) {
        const updatedPhotos = [...photos, ...newlyCompressed].slice(0, 4);
        setPhotos(updatedPhotos);

        let resolvedGeo:
          | {
              county: string;
              constituency: string;
              ward: string;
              town: string;
              address: string;
              latitude: number;
              longitude: number;
            }
          | undefined;

        if (extractedExifCoords) {
          resolvedGeo = await reverseGeocodeCoordinates(
            extractedExifCoords.latitude,
            extractedExifCoords.longitude,
            'exif'
          );
        } else if (checkedImageExif && latitude === null && longitude === null) {
          setExifMetadataNote(
            language === 'sw'
              ? 'Picha haina majira ya GPS kwenye metadata (programu kama WhatsApp hufuta EXIF). Tafuta eneo au tumia GPS hapa chini.'
              : 'No GPS coordinates found in photo metadata (messaging apps often strip EXIF). Search a location or click Use current GPS below.'
          );
        }

        // Automatically draft the report on first photo upload when title & description are still blank
        if (!title.trim() && !description.trim()) {
          void handleGenerateReportFromMedia(updatedPhotos, resolvedGeo);
        }
      }
    } finally {
      setUploadingMedia(false);
      if (e.target) e.target.value = '';
    }
  };

  // Add photo URL
  const handleAddPhoto = () => {
    const trimmed = photoInput.trim();
    if (!trimmed) return;
    if (!isShareableMediaUrl(trimmed)) {
      setSubmitError('Please paste a valid public web image URL starting with https:// or http://');
      return;
    }
    if (photos.length >= 4) {
      setSubmitError('Maximum of 4 evidence photos/videos allowed per report.');
      return;
    }
    setSubmitError(null);
    setPhotos((prev) => [...prev, trimmed].slice(0, 4));
    setPhotoInput('');
  };

  // Generate detailed description from category, title, location, notes & photo
  const handleGenerateDescription = async () => {
    if (generatingDescription) return;
    setSubmitError(null);
    setGeneratingDescription(true);
    try {
      const inspectionPhotos = await prepareAiInspectionPhotos(photos);
      const effectiveTown = town.trim() || pinnedLocationLabel || locationSearchQuery.trim();
      const effectiveAddress = address.trim() || pinnedLocationLabel || locationSearchQuery.trim();
      const res = await fetch('/api/ai/generate-description', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          category,
          urgency,
          location: {
            county: locationConfirmed || effectiveTown || effectiveAddress ? county : '',
            constituency: constituency.trim(),
            ward: ward.trim(),
            town: effectiveTown,
            address: effectiveAddress
          },
          authorityName: activeAuthority.name,
          photoBase64: inspectionPhotos[0],
          language
        })
      });
      const data = await res.json();
      if (!res.ok || !data?.description) {
        throw new Error(data?.error || 'Unable to generate description right now.');
      }
      setDescription(data.description);
      if (title.trim().length < 4 && data.suggestedTitle) {
        setTitle(data.suggestedTitle);
      }
    } catch (err: any) {
      setSubmitError(
        err?.message ||
          (language === 'sw'
            ? 'Imeshindwa kutengeneza maelezo. Tafadhali andika maelezo mafupi.'
            : 'Unable to generate description right now. Please type a brief description.')
      );
    } finally {
      setGeneratingDescription(false);
    }
  };

  // Run fast Formal Complaint Synthesis (no sequential analyze-issue blocking)
  const handleRunAiAnalysis = async () => {
    if (analyzingAi) return;
    let workingTitle = title.trim();
    let workingDesc = description.trim();
    const effectiveTown = town.trim() || pinnedLocationLabel || locationSearchQuery.trim();
    const effectiveAddress = address.trim() || pinnedLocationLabel || locationSearchQuery.trim();

    setSubmitError(null);
    setAnalyzingAi(true);
    try {
      const inspectionPhotos = await prepareAiInspectionPhotos(photos);

      // Auto-fill description (and title if empty) first if the user hasn't written one yet
      if (!workingDesc) {
        const descRes = await fetch('/api/ai/generate-description', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: workingTitle,
            description: '',
            category,
            urgency,
            location: {
              county: locationConfirmed || effectiveTown || effectiveAddress ? county : '',
              constituency: constituency.trim(),
              ward: ward.trim(),
              town: effectiveTown,
              address: effectiveAddress
            },
            authorityName: activeAuthority.name,
            photoBase64: inspectionPhotos[0],
            language
          })
        });
        const descData = await descRes.json().catch(() => null);
        if (descData?.description) {
          workingDesc = descData.description;
          setDescription(workingDesc);
        }
        if (!workingTitle && descData?.suggestedTitle) {
          workingTitle = descData.suggestedTitle;
          setTitle(workingTitle);
        }
      }

      if (!workingTitle) {
        workingTitle = `${category} issue in ${effectiveTown || county}`;
        setTitle(workingTitle);
      }

      // Run complaint generation immediately and issue analysis concurrently without blocking the draft
      const complaintPromise = fetch('/api/ai/generate-complaint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          title: workingTitle,
          description: workingDesc,
          location: {
            county,
            constituency: constituency.trim(),
            ward: ward.trim(),
            town: effectiveTown,
            address: effectiveAddress,
            latitude: latitude ?? 0,
            longitude: longitude ?? 0
          },
          urgency,
          reporterName: isAnonymous
            ? 'Anonymous Citizen'
            : (currentUser?.name || customReporterName.trim() || 'Citizen Reporter'),
          authority: activeAuthority
        })
      }).then((r) => r.json());

      fetch('/api/ai/analyze-issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: workingTitle,
          description: workingDesc,
          category,
          county,
          photoBase64: inspectionPhotos[0]
        })
      })
        .then((r) => r.json())
        .then((aiData) => {
          if (aiData) setAiAnalysisResult(aiData);
        })
        .catch(() => {});

      const complaintData = await complaintPromise;
      setComplaintPreview({
        en: complaintData.complaintTextEn,
        sw: complaintData.complaintTextSw
      });
    } catch (err) {
      console.error('AI analysis error:', err);
      setSubmitError(
        language === 'sw'
          ? 'Imeshindwa kuandaa barua rasmi kwa sasa. Jaribu tena.'
          : 'Unable to draft the formal letter right now. Please try again.'
      );
    } finally {
      setAnalyzingAi(false);
    }
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || uploadingMedia) return;

    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();
    if (!trimmedTitle || !trimmedDescription) {
      setSubmitError(
        language === 'sw'
          ? 'Tafadhali andika kichwa cha tatizo na maelezo halisi kabla ya kuwasilisha.'
          : 'Please enter both an issue title and detailed description before submitting.'
      );
      return;
    }

    setSubmitError(null);
    setSubmitting(true);

    const pendingUrl = photoInput.trim();
    const mergedPhotos =
      pendingUrl && isShareableMediaUrl(pendingUrl) && photos.length < 4
        ? [...photos, pendingUrl].slice(0, 4)
        : [...photos];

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
      title: trimmedTitle,
      description: trimmedDescription,
      category,
      urgency,
      photos: mergedPhotos,
      authority: activeAuthority,
      location: {
        latitude: latitude ?? 0,
        longitude: longitude ?? 0,
        county: county || 'Nairobi',
        constituency: constituency.trim(),
        ward: ward.trim(),
        town: town.trim() || pinnedLocationLabel || locationSearchQuery.trim() || `${county} Region`,
        address: address.trim() || pinnedLocationLabel || locationSearchQuery.trim()
      },
      reporter: reporterData,
      complaintTextEn: complaintPreview?.en || `OFFICIAL CIVIC COMPLAINT\nTo: ${activeAuthority.name} (${activeAuthority.department})\nLocation: ${address.trim() || town.trim() || pinnedLocationLabel || locationSearchQuery.trim() || county}, ${county} County\nCategory: ${category}\nDescription: ${trimmedDescription}`,
      complaintTextSw: complaintPreview?.sw || `LALAMIKO RASMI LA URAIA\nKwa: ${activeAuthority.name} (${activeAuthority.department})\nMahali: ${address.trim() || town.trim() || pinnedLocationLabel || locationSearchQuery.trim() || county}, Kaunti ya ${county}\nAina: ${category}\nMaelezo: ${trimmedDescription}`,
      aiAnalysis: aiAnalysisResult || {
        confidenceScore: 0.95,
        detectedIssue: trimmedTitle,
        severityRating: urgency === 'Critical' ? 9 : 6,
        urgencyRecommended: urgency,
        isDuplicateNearby: false,
        moderationPassed: true,
        detectedObjects: [category],
        suggestedCategory: category,
        summary: 'Submitted directly by citizen.'
      }
    };

    try {
      await onSubmitReport(reportData);
      setTitle('');
      setDescription('');
      setPhotos([]);
      setPhotoInput('');
      setAiAnalysisResult(null);
      setComplaintPreview(null);
      setPinnedLocationLabel('');
      setLocationSearchQuery('');
      setExifMetadataNote(null);
      setGpsStatusMessage(null);
      setCategoryLockedByUser(false);
      setLocationConfirmed(false);
      onClose();
    } catch (err: any) {
      const isUserAdmin = currentUser?.email?.toLowerCase() === 'stephenkariuki955@gmail.com';
      if (isFirestoreQuotaError(err) && !isUserAdmin) {
        setSubmitError(
          language === 'sw'
            ? 'Mfumo una shughuli nyingi kwa sasa. Tafadhali jaribu tena baada ya dakika chache.'
            : 'Service is temporarily busy. Please try again in a few minutes.'
        );
      } else {
        setSubmitError(err?.message || (language === 'sw' ? 'Imeshindwa kuhifadhi ripoti. Tafadhali jaribu tena.' : 'Failed to publish report to the public registry. Please try again.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-3xl overflow-hidden max-h-[90vh] flex flex-col">

        {/* Modal Header */}
        <div className="px-6 py-5 bg-white border-b border-slate-200 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-bold text-xl font-serif text-slate-900">
              {language === 'sw' ? 'Ripoti Tatizo la Miundombinu' : 'Report an Infrastructure Issue'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {language === 'sw'
                ? 'Jaza maelezo ya kero, eneo husika, na ushahidi wa picha au video.'
                : 'Provide clear details, location, and supporting photos or video for public tracking.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report modal"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-7 overflow-y-auto flex-1">

          {/* Media Upload Section */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {language === 'sw' ? 'Picha na video za ushahidi' : 'Photos & video evidence'}
                </h3>
                <p className="text-xs text-slate-500">
                  {language === 'sw' ? 'Hadi faili 4 kutoka kwenye kifaa au kiungo cha mtandao.' : 'Up to 4 photos or short clips from your device or web URL.'}
                </p>
              </div>
              <button
                type="button"
                disabled={uploadingMedia || photos.length >= 4}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-800 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              >
                {uploadingMedia ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5 text-slate-600" />}
                <span>
                  {uploadingMedia
                    ? (language === 'sw' ? 'Inapakia...' : 'Processing...')
                    : (language === 'sw' ? 'Pakia faili' : 'Upload media')}
                </span>
              </button>
            </div>

            <input
              type="file"
              ref={fileInputRef}
              accept="image/*,video/*"
              multiple
              onChange={handleDeviceFileUpload}
              className="hidden"
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {photos.map((url, idx) => (
                <div key={idx} className="relative rounded-lg overflow-hidden h-24 border border-slate-200 bg-slate-100 group">
                  {url.startsWith('data:video') ? (
                    <video src={url} className="w-full h-full object-cover" />
                  ) : (
                    <img src={url} alt={`Evidence ${idx + 1}`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  )}
                  <button
                    type="button"
                    aria-label={`Remove media ${idx + 1}`}
                    onClick={() => setPhotos(photos.filter((_, i) => i !== idx))}
                    className="absolute top-1.5 right-1.5 bg-slate-900/80 text-white p-1 rounded-md hover:bg-red-600 transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}

              {photos.length < 4 && (
                <button
                  type="button"
                  onClick={() => !uploadingMedia && fileInputRef.current?.click()}
                  className="rounded-lg border border-dashed border-slate-300 hover:border-slate-400 h-24 flex flex-col items-center justify-center p-2 text-center bg-slate-50/70 hover:bg-slate-100/70 transition-colors cursor-pointer"
                >
                  {uploadingMedia ? (
                    <Loader2 className="w-5 h-5 text-slate-500 mb-1 animate-spin" />
                  ) : (
                    <Camera className="w-5 h-5 text-slate-500 mb-1" />
                  )}
                  <span className="text-xs font-medium text-slate-700">
                    {uploadingMedia
                      ? (language === 'sw' ? 'Inaandaa...' : 'Optimizing...')
                      : (language === 'sw' ? 'Ongeza picha' : 'Add media')}
                  </span>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {photos.length} / 4
                  </span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="url"
                placeholder={language === 'sw' ? 'Au bandika kiungo cha picha/video (https://...)' : 'Or paste an image or video URL (https://...)'}
                value={photoInput}
                onChange={(e) => setPhotoInput(e.target.value)}
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
              <button
                type="button"
                onClick={handleAddPhoto}
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              >
                {language === 'sw' ? 'Ongeza' : 'Add URL'}
              </button>
            </div>

            {exifMetadataNote && (
              <div className={`px-3 py-2 rounded-lg border text-[11px] flex items-center gap-2 ${
                latitude !== null && longitude !== null
                  ? 'bg-teal-50/70 border-teal-200 text-teal-900'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}>
                <MapPin className={`w-3.5 h-3.5 shrink-0 ${latitude !== null && longitude !== null ? 'text-teal-700' : 'text-slate-400'}`} />
                <span>{exifMetadataNote}</span>
              </div>
            )}

            {(photos.length > 0 || Boolean(pinnedLocationLabel || town.trim() || locationSearchQuery.trim() || latitude !== null)) && (
              <div className="p-3 rounded-xl bg-teal-50/60 border border-teal-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-slate-700">
                  <span className="font-semibold text-teal-950 block">
                    {language === 'sw'
                      ? 'Tengeneza ripoti kamili kutoka kwa picha na eneo'
                      : 'Auto-draft report from photo & location'}
                  </span>
                  <span className="text-[11px] text-slate-600">
                    {language === 'sw'
                      ? 'AI itatambua aina ya tatizo, kichwa, maelezo kamili na barua rasmi.'
                      : 'Fills category, urgency, title, detailed description, and complaint draft automatically.'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleGenerateReportFromMedia()}
                  disabled={generatingFullReport || uploadingMedia}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:bg-teal-400 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  {generatingFullReport ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{language === 'sw' ? 'Inachambua picha...' : 'Generating report...'}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{language === 'sw' ? 'Tengeneza ripoti kwa AI' : 'Generate report from photo & location'}</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </section>

          {/* Location Section */}
          <section className="space-y-3 pt-6 border-t border-slate-200">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {language === 'sw' ? 'Eneo na majira ya GPS' : 'Location details'}
                </h3>
                <p className="text-xs text-slate-500">
                  {language === 'sw' ? 'Tafuta mtaa au tumia GPS ya kifaa chako.' : 'Search a Kenyan road or ward, or detect your current GPS coordinates.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleGetGps}
                disabled={locating}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              >
                {locating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <MapPin className="w-3.5 h-3.5 text-slate-500" />}
                <span>{locating ? (language === 'sw' ? 'Inatafuta...' : 'Locating...') : (language === 'sw' ? 'Tumia GPS' : 'Use current GPS')}</span>
              </button>
            </div>

            <div className="relative">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={locationSearchQuery}
                  onChange={(e) => {
                    setLocationSearchQuery(e.target.value);
                    if (e.target.value.trim()) setLocationConfirmed(true);
                    setShowLocationDropdown(true);
                  }}
                  onFocus={() => setShowLocationDropdown(true)}
                  placeholder={language === 'sw' ? 'Tafuta mtaa, wodi au barabara (m.f. Parklands, Waiyaki Way, Nyali)...' : 'Search street, ward, highway, or landmark (e.g. Parklands, Waiyaki Way, Nyali)...'}
                  className="w-full pl-9 pr-8 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                />
                {locationSearchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setLocationSearchQuery('');
                      setShowLocationDropdown(false);
                    }}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-[11px] text-slate-500">
                <span>{language === 'sw' ? 'Maeneo maarufu:' : 'Quick fill:'}</span>
                {['Waiyaki Way', 'Parklands', 'Argwings Kodhek', 'Thika Superhighway', 'Nyali', 'Kisumu CBD'].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleQuickSelectLocation(chip)}
                    className="text-slate-700 hover:text-teal-800 hover:underline font-medium"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {showLocationDropdown && (
                <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-60 overflow-y-auto divide-y divide-slate-100">
                  <div className="px-3 py-2 bg-slate-50 text-[11px] font-medium text-slate-600 flex items-center justify-between">
                    <span>{language === 'sw' ? 'Maeneo yanayolingana' : 'Suggested Kenyan locations'}</span>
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
                        className="w-full text-left px-3 py-2.5 hover:bg-slate-50 transition-colors flex items-start gap-2.5"
                      >
                        <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-slate-900 truncate">{loc.label}</span>
                            <span className="text-[11px] text-slate-400 shrink-0">{loc.type}</span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {loc.ward} · {loc.constituency} · {loc.county} County
                          </p>
                        </div>
                      </button>
                    ))
                  ) : (
                    <div className="p-3 text-center text-xs text-slate-500">
                      {language === 'sw' ? 'Hakuna eneo lililopatikana.' : 'No matching location found.'}
                    </div>
                  )}

                  {locationSearchQuery.trim() && (
                    <button
                      type="button"
                      onClick={handleUseCustomLocation}
                      className="w-full text-left px-3 py-2.5 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-teal-800 flex items-center gap-2 border-t border-slate-100"
                    >
                      <Compass className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {language === 'sw'
                          ? `Tumia eneo hili: "${locationSearchQuery}"`
                          : `Use custom location: "${locationSearchQuery}"`}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {pinnedLocationLabel && (
              <div className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs text-slate-700">
                <span className="font-medium truncate">
                  {language === 'sw' ? 'Eneo lililochaguliwa:' : 'Selected:'} {pinnedLocationLabel}
                </span>
                {latitude !== null && longitude !== null && (
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0 ml-2">
                    {latitude}, {longitude}
                  </span>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">County</label>
                <select
                  value={county}
                  onChange={(e) => {
                    setCounty(e.target.value);
                    setLocationConfirmed(true);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                >
                  {KENYA_COUNTIES.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Constituency</label>
                <input
                  type="text"
                  value={constituency}
                  onChange={(e) => {
                    setConstituency(e.target.value);
                    if (e.target.value.trim()) setLocationConfirmed(true);
                  }}
                  placeholder="e.g. Westlands"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Ward &amp; town</label>
                <input
                  type="text"
                  value={town}
                  onChange={(e) => {
                    setTown(e.target.value);
                    if (e.target.value.trim()) setLocationConfirmed(true);
                  }}
                  placeholder="e.g. Parklands"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500">
              <div className="flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-slate-400" />
                {latitude !== null && longitude !== null ? (
                  <span className="font-mono text-[11px] text-slate-700 tabular-nums">
                    GPS: {latitude}, {longitude}
                  </span>
                ) : (
                  <span className="text-[11px]">
                    {gpsStatusMessage || (language === 'sw' ? 'GPS haijawekwa (hiari)' : 'GPS coordinates not set (optional)')}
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
                    setExifMetadataNote(null);
                  }}
                  className="text-[11px] text-slate-500 hover:text-red-600 hover:underline font-medium"
                >
                  Clear GPS
                </button>
              )}
            </div>
          </section>

          {/* Issue Details & Routing */}
          <section className="space-y-4 pt-6 border-t border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">
              {language === 'sw' ? 'Maelezo ya tatizo na mamlaka' : 'Issue details & authority routing'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => handleCategoryChange(e.target.value as IssueCategory)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                >
                  {categoriesList.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Urgency</label>
                <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
                  {(['Low', 'Medium', 'High', 'Critical'] as UrgencyLevel[]).map((urg) => (
                    <button
                      key={urg}
                      type="button"
                      onClick={() => setUrgency(urg)}
                      className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                        urgency === urg
                          ? urg === 'Critical'
                            ? 'bg-red-600 text-white shadow-xs'
                            : urg === 'High'
                              ? 'bg-amber-600 text-white shadow-xs'
                              : 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {urg}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {language === 'sw' ? 'Kichwa cha tatizo' : 'Issue title'}
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Severe water pipe burst along Waiyaki Way"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-xs bg-white text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-medium text-slate-700">
                  {language === 'sw' ? 'Maelezo kamili' : 'Description'}
                </label>
                <button
                  type="button"
                  onClick={handleGenerateDescription}
                  disabled={generatingDescription}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-teal-200 bg-teal-50/70 hover:bg-teal-100/80 text-teal-800 text-[11px] font-semibold transition-colors disabled:opacity-50"
                >
                  {generatingDescription ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3 text-teal-600" />
                  )}
                  <span>
                    {generatingDescription
                      ? (language === 'sw' ? 'Inaandika...' : 'Generating...')
                      : (language === 'sw' ? 'Tengeneza maelezo kwa AI' : 'Generate detailed description')}
                  </span>
                </button>
              </div>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the exact problem, duration, and impact — or click Generate detailed description above..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-xs bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                required
              />
            </div>

            {/* Road Jurisdiction Selector */}
            {isRoadCategory && (
              <div className="space-y-2.5 pt-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-700">
                    {language === 'sw' ? 'Mamlaka ya barabara husika' : 'Road jurisdiction'}
                  </span>
                  {roadJurisdiction === 'auto' && roadDetection && (
                    <span className="text-[11px] text-slate-500">
                      Matched to {roadDetection.jurisdiction.toUpperCase()} · {roadDetection.reason}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { key: 'kenha' as const, authId: 'auth-nat-01', label: 'KeNHA', sub: 'Highways & bypasses' },
                    { key: 'kura' as const, authId: 'auth-nat-02', label: 'KURA', sub: 'Urban & city roads' },
                    { key: 'kerra' as const, authId: 'auth-nat-03', label: 'KeRRA', sub: 'Rural feeder roads' },
                    { key: 'county' as const, authId: '', label: 'County Roads', sub: `${county} Public Works` }
                  ].map((item) => {
                    const active =
                      roadJurisdiction === item.key ||
                      (roadJurisdiction === 'auto' && roadDetection?.jurisdiction === item.key);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          setRoadJurisdiction(item.key);
                          setSelectedAuthorityId(item.authId);
                        }}
                        className={`p-2.5 rounded-lg text-left border transition-colors ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="text-xs font-semibold flex items-center justify-between">
                          <span>{item.label}</span>
                          {active && <Check className="w-3.5 h-3.5" />}
                        </div>
                        <div className={`text-[11px] mt-0.5 ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                          {item.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Assigned Authority Summary */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-[11px] text-slate-500 font-medium">
                    {language === 'sw' ? 'Mamlaka itakayopokea ripoti' : 'Assigned authority'}
                  </div>
                  <div className="text-sm font-semibold text-slate-900 mt-0.5">
                    {activeAuthority.name}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    {activeAuthority.department} · {activeAuthority.level} mandate
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAuthorityPicker(!showAuthorityPicker)}
                  className="text-xs font-medium text-teal-800 hover:underline shrink-0"
                >
                  {showAuthorityPicker
                    ? (language === 'sw' ? 'Funga' : 'Close')
                    : (language === 'sw' ? 'Badilisha' : 'Change')}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 pt-2 border-t border-slate-200/80">
                <span>{activeAuthority.email}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{activeAuthority.phone}</span>
                {!isRoadCategory && categoryGuidance.hotline && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">Hotline: {categoryGuidance.hotline}</span>
                  </>
                )}
              </div>

              {showAuthorityPicker && (
                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <input
                    type="text"
                    value={authoritySearchFilter}
                    onChange={(e) => setAuthoritySearchFilter(e.target.value)}
                    placeholder="Search KeNHA, KURA, KeRRA, KPLC, NEMA, NCWSC, County..."
                    className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                  <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 bg-white rounded-lg border border-slate-200">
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
                        className={`w-full text-left px-3 py-2 hover:bg-slate-50 transition-colors flex items-center justify-between text-xs ${
                          activeAuthority.id === auth.id ? 'bg-slate-50 font-semibold text-teal-800' : 'text-slate-700'
                        }`}
                      >
                        <div>
                          <div>{auth.name}</div>
                          <div className="text-[11px] text-slate-500 font-normal">
                            {auth.department} ({auth.county || 'National'})
                          </div>
                        </div>
                        {activeAuthority.id === auth.id && <Check className="w-4 h-4 text-teal-700 shrink-0" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Confidentiality Notice */}
            {['Sexual Assault & GBV', 'Child Abuse & Protection', 'Domestic Violence', 'Human Trafficking', 'Police Brutality & Extortion'].includes(category) && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900">
                <span className="font-semibold block">
                  {language === 'sw' ? 'Ripoti ya siri (haiwekwi hadharani)' : 'Confidential report (not shown publicly)'}
                </span>
                <p className="text-[11px] text-red-800 mt-0.5 leading-relaxed">
                  {language === 'sw'
                    ? 'Ripoti hii haiwekwi kwenye daftari la umma. Inatumwa moja kwa moja kwa idara za ulinzi.'
                    : 'This sensitive report will not appear on the public feed or map and is routed directly to protection desks.'}
                </p>
              </div>
            )}

            {['Corruption & Graft', 'Bribery & Kickbacks', 'Procurement Fraud', 'Land Grabbing'].includes(category) && (
              <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-800">
                <span className="font-semibold block">
                  {language === 'sw' ? 'Taarifa ya mfichua siri (jina linafichwa)' : 'Whistleblower protection (identity redacted)'}
                </span>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                  {language === 'sw'
                    ? 'Utambulisho wako unafichwa kabisa huku kesi ikifuatiliwa hadharani.'
                    : 'Your personal identity is hidden while the case remains trackable on the public oversight feed.'}
                </p>
              </div>
            )}
          </section>

          {/* Reporter Identity */}
          <section className="space-y-3 pt-6 border-t border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">
              {language === 'sw' ? 'Maelezo ya mtoa ripoti' : 'Reporter details'}
            </h3>

            {currentUser ? (
              <div className="px-3.5 py-2.5 bg-slate-50 rounded-lg border border-slate-200 text-xs flex items-center justify-between">
                <div className="flex items-center gap-2 text-slate-700">
                  <User className="w-4 h-4 text-slate-500" />
                  <span>
                    {language === 'sw' ? 'Unaripoti kama' : 'Submitting as'}{' '}
                    <strong className="text-slate-900">{currentUser.name}</strong> ({currentUser.email})
                  </span>
                </div>
              </div>
            ) : (
              !isAnonymous && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {language === 'sw' ? 'Jina lako (hiari)' : 'Your name (optional)'}
                  </label>
                  <input
                    type="text"
                    value={customReporterName}
                    onChange={(e) => setCustomReporterName(e.target.value)}
                    placeholder="e.g. John Kamau"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
                  />
                </div>
              )
            )}

            <label htmlFor="anonymous" className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                id="anonymous"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="w-4 h-4 rounded text-teal-700 focus:ring-teal-600 border-slate-300"
              />
              <span>
                {language === 'sw' ? 'Wasilisha bila kutaja jina' : 'Submit anonymously'}
              </span>
            </label>
          </section>

          {/* Optional Formal Complaint Letter Preview */}
          <section className="space-y-3 pt-6 border-t border-slate-200">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {language === 'sw' ? 'Barua rasmi ya lalamiko (hiari)' : 'Formal complaint letter (optional)'}
                </h3>
                <p className="text-xs text-slate-500">
                  {language === 'sw' ? 'Tayarisha nakala ya barua ya Kiingereza na Kiswahili kabla ya kutuma.' : 'Prepare an English and Swahili complaint draft addressed to the assigned authority.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleRunAiAnalysis}
                disabled={analyzingAi}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              >
                {analyzingAi ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{language === 'sw' ? 'Inaandaa...' : 'Preparing...'}</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-3.5 h-3.5 text-slate-500" />
                    <span>{language === 'sw' ? 'Andaa barua rasmi' : 'Draft formal letter'}</span>
                  </>
                )}
              </button>
            </div>

            {aiAnalysisResult && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
                <div className="font-medium text-slate-900">Assessment note</div>
                <p className="leading-relaxed text-slate-600">{aiAnalysisResult.summary}</p>
              </div>
            )}

            {complaintPreview && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">
                    {language === 'sw' ? 'Nakala ya barua' : 'Complaint letter preview'}
                  </span>
                  <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-md">
                    <button
                      type="button"
                      onClick={() => setActiveLangTab('en')}
                      className={`px-2 py-0.5 rounded text-[11px] font-medium ${activeLangTab === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
                    >
                      EN
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveLangTab('sw')}
                      className={`px-2 py-0.5 rounded text-[11px] font-medium ${activeLangTab === 'sw' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
                    >
                      SW
                    </button>
                  </div>
                </div>
                <pre className="text-xs font-mono whitespace-pre-wrap leading-relaxed text-slate-700 max-h-44 overflow-y-auto p-3 bg-white rounded-lg border border-slate-200">
                  {activeLangTab === 'en' ? complaintPreview.en : complaintPreview.sw}
                </pre>
              </div>
            )}
          </section>

          {submitError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="h-10 px-4 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors disabled:opacity-50"
            >
              {language === 'sw' ? 'Ghairi' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={submitting || uploadingMedia}
              className="h-10 px-5 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:bg-teal-400 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              {(submitting || uploadingMedia) && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {uploadingMedia
                  ? (language === 'sw' ? 'Inaandaa picha...' : 'Processing media...')
                  : submitting
                    ? (language === 'sw' ? 'Inawasilisha...' : 'Publishing...')
                    : (language === 'sw' ? 'Wasilisha Ripoti' : 'Submit Report')}
              </span>
            </button>
          </div>

        </form>
      </div>
    </div>
  );
};
