import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { MapPin, Filter, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { IssueReport, IssueCategory } from '../types';
import { KENYA_COUNTIES } from '../data/initialData';
import { resolveKenyanCoordinates, getCountyCentroid } from '../data/kenyanLocations';

interface InteractiveMapProps {
  reports: IssueReport[];
  openReportDetail: (report: IssueReport) => void;
  language: 'en' | 'sw';
}

export const InteractiveMap: React.FC<InteractiveMapProps> = ({
  reports,
  openReportDetail,
  language
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const [selectedCounty, setSelectedCounty] = useState('All');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');

  const categoriesList: IssueCategory[] = [
    'Pothole', 'Flooding', 'Water Leak', 'Sewage', 'Broken Streetlight',
    'Illegal Dumping', 'Garbage', 'Broken Traffic Lights', 'Public Hospital',
    'Public School', 'Environment', 'Roads', 'Electricity', 'Public Safety',
    'Corruption & Graft', 'Bribery & Kickbacks', 'Procurement Fraud', 'Land Grabbing', 'Other'
  ];

  // Filter reports
  const filteredMapReports = reports.filter(r => {
    if (r.isConfidential || r.sensitivityLevel === 'Confidential_NonPublic') return false;
    if (selectedCounty !== 'All' && r.location.county.toLowerCase() !== selectedCounty.toLowerCase()) return false;
    if (selectedCategory !== 'All' && r.category.toLowerCase() !== selectedCategory.toLowerCase()) return false;
    if (selectedStatus !== 'All' && r.status.toLowerCase() !== selectedStatus.toLowerCase()) return false;
    return true;
  });

  const prevCountyRef = useRef<string>('All');

  // Initialize Map centered on Kenya with strict geographic bounds
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const kenyaBounds = L.latLngBounds(
        L.latLng(-5.3, 33.4),
        L.latLng(5.5, 42.4)
      );

      const map = L.map(mapContainerRef.current, {
        center: [-0.3, 37.8],
        zoom: 6,
        minZoom: 6,
        maxZoom: 18,
        maxBounds: kenyaBounds,
        maxBoundsViscosity: 0.85
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | FixMyCountry Kenya',
        maxZoom: 18
      }).addTo(map);

      markersLayerRef.current = L.layerGroup().addTo(map);
      mapInstanceRef.current = map;
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Update Markers (strictly validated within Kenya borders)
  useEffect(() => {
    if (!mapInstanceRef.current || !markersLayerRef.current) return;

    markersLayerRef.current.clearLayers();
    const resolvedLatLngs: L.LatLngExpression[] = [];

    filteredMapReports.forEach((report) => {
      const isResolved = report.status === 'Resolved' || report.status === 'Closed';
      const isUrgent = report.urgency === 'Critical' || report.urgency === 'High';

      const resolvedCoords = resolveKenyanCoordinates(report.location, report.id);
      resolvedLatLngs.push([resolvedCoords.latitude, resolvedCoords.longitude]);

      const colorClass = isResolved ? '#22C55E' : isUrgent ? '#EF4444' : '#F59E0B';

      const customIcon = L.divIcon({
        className: 'custom-pin-marker',
        html: `
          <div style="
            background-color: ${colorClass};
            width: 28px;
            height: 28px;
            border-radius: 50%;
            border: 3px solid white;
            box-shadow: 0 4px 10px rgba(0,0,0,0.3);
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-weight: bold;
            font-size: 11px;
          ">
            ${isResolved ? '✓' : '!'}
          </div>
        `,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });

      const marker = L.marker([resolvedCoords.latitude, resolvedCoords.longitude], { icon: customIcon });

      const popupContent = document.createElement('div');
      popupContent.className = 'p-2 space-y-2 max-w-[230px] font-sans';

      const refEl = document.createElement('div');
      refEl.style.fontWeight = '700';
      refEl.style.fontSize = '12px';
      refEl.style.color = '#0f172a';
      refEl.style.marginBottom = '2px';
      refEl.textContent = report.referenceNumber || '';

      const titleEl = document.createElement('div');
      titleEl.style.fontWeight = '600';
      titleEl.style.fontSize = '13px';
      titleEl.style.color = '#0f766e';
      titleEl.style.lineHeight = '1.2';
      titleEl.textContent = report.title || '';

      const locEl = document.createElement('div');
      locEl.style.fontSize = '11px';
      locEl.style.color = '#64748b';
      const placeDisplay = [report.location.address || report.location.town, report.location.county]
        .filter(Boolean)
        .join(', ');
      locEl.textContent = resolvedCoords.isApproximate
        ? `${placeDisplay} (County area pin)`
        : placeDisplay;

      const footerEl = document.createElement('div');
      footerEl.style.display = 'flex';
      footerEl.style.justifyContent = 'space-between';
      footerEl.style.alignItems = 'center';
      footerEl.style.marginTop = '6px';

      const catEl = document.createElement('span');
      catEl.style.fontSize = '10px';
      catEl.style.fontWeight = '700';
      catEl.style.background = '#f1f5f9';
      catEl.style.padding = '2px 6px';
      catEl.style.borderRadius = '4px';
      catEl.textContent = report.category || '';

      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.style.background = '#0f766e';
      viewBtn.style.color = 'white';
      viewBtn.style.border = 'none';
      viewBtn.style.borderRadius = '6px';
      viewBtn.style.padding = '4px 8px';
      viewBtn.style.fontSize = '10px';
      viewBtn.style.fontWeight = 'bold';
      viewBtn.style.cursor = 'pointer';
      viewBtn.textContent = language === 'sw' ? 'Tazama' : 'View Details';
      viewBtn.addEventListener('click', () => {
        openReportDetail(report);
      });

      footerEl.append(catEl, viewBtn);
      popupContent.append(refEl, titleEl, locEl, footerEl);

      marker.bindPopup(popupContent);
      markersLayerRef.current?.addLayer(marker);
    });

    if (selectedCounty !== 'All') {
      if (resolvedLatLngs.length === 1) {
        mapInstanceRef.current.setView(resolvedLatLngs[0], 12, { animate: true });
      } else if (resolvedLatLngs.length > 1) {
        mapInstanceRef.current.fitBounds(L.latLngBounds(resolvedLatLngs), { padding: [48, 48], maxZoom: 13 });
      } else {
        const centroid = getCountyCentroid(selectedCounty);
        mapInstanceRef.current.setView([centroid.latitude, centroid.longitude], 11, { animate: true });
      }
    } else if (prevCountyRef.current !== 'All') {
      mapInstanceRef.current.setView([-0.3, 37.8], 6, { animate: true });
    }
    prevCountyRef.current = selectedCounty;
  }, [filteredMapReports, openReportDetail, language, selectedCounty]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-serif text-slate-900 flex items-center space-x-2">
            <MapPin className="w-8 h-8 text-teal-600" />
            <span>{language === 'sw' ? 'Ramani ya Kitaifa ya Kero' : 'Interactive Kenya Issue Map'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {language === 'sw' ? 'Gusa alama za ramani ili kuona ripoti za kijiografia katika kaunti zote 47.' : 'Click pin markers to explore geographic civic reports across all 47 Kenyan counties.'}
          </p>
        </div>

        {/* Legend */}
        <div className="flex items-center space-x-3 text-xs bg-white p-2.5 rounded-xl border border-slate-200/80 shadow-xs">
          <span className="flex items-center space-x-1 font-semibold text-slate-700">
            <span className="w-3 h-3 rounded-full bg-red-500" />
            <span>Urgent / Unresolved</span>
          </span>
          <span className="flex items-center space-x-1 font-semibold text-slate-700">
            <span className="w-3 h-3 rounded-full bg-amber-500" />
            <span>In Progress</span>
          </span>
          <span className="flex items-center space-x-1 font-semibold text-slate-700">
            <span className="w-3 h-3 rounded-full bg-emerald-500" />
            <span>Resolved</span>
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">County Filter</label>
          <select
            value={selectedCounty}
            onChange={(e) => setSelectedCounty(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800"
          >
            <option value="All">All Counties (47)</option>
            {KENYA_COUNTIES.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Category Filter</label>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800"
          >
            <option value="All">All Categories</option>
            {categoriesList.map(cat => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Status Filter</label>
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800"
          >
            <option value="All">All Statuses</option>
            <option value="Reported">Reported</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
          </select>
        </div>
      </div>

      {/* Map Container */}
      <div className="bg-white rounded-3xl p-2 border border-slate-200/80 shadow-md">
        <div ref={mapContainerRef} className="w-full h-[600px] rounded-2xl z-10" />
      </div>

    </div>
  );
};
