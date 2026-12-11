export interface LocationSuggestion {
  id: string;
  label: string;
  ward: string;
  constituency: string;
  county: string;
  town: string;
  address: string;
  latitude: number;
  longitude: number;
  type: 'Street' | 'Ward / Suburb' | 'Landmark' | 'Major Highway' | 'County Hub';
  popular?: boolean;
}

export const KENYAN_LOCATION_SUGGESTIONS: LocationSuggestion[] = [
  // --- NAIROBI COUNTY ---
  {
    id: 'nbo-01',
    label: 'Kenyatta Avenue, Nairobi CBD',
    ward: 'CBD / Landimawe',
    constituency: 'Starehe',
    county: 'Nairobi',
    town: 'Nairobi CBD',
    address: 'Kenyatta Avenue, Near GPO & Reinsurance Plaza',
    latitude: -1.2864,
    longitude: 36.8172,
    type: 'Street',
    popular: true
  },
  {
    id: 'nbo-02',
    label: 'Moi Avenue, Nairobi CBD',
    ward: 'CBD',
    constituency: 'Starehe',
    county: 'Nairobi',
    town: 'Nairobi CBD',
    address: 'Moi Avenue, Near Kenya National Archives',
    latitude: -1.2842,
    longitude: 36.8248,
    type: 'Street',
    popular: true
  },
  {
    id: 'nbo-03',
    label: 'Waiyaki Way, Westlands',
    ward: 'Parklands / Highridge',
    constituency: 'Westlands',
    county: 'Nairobi',
    town: 'Westlands',
    address: 'Waiyaki Way, Near Safaricom HQ & ABC Place',
    latitude: -1.2652,
    longitude: 36.8021,
    type: 'Major Highway',
    popular: true
  },
  {
    id: 'nbo-04',
    label: 'Argwings Kodhek Road, Kilimani',
    ward: 'Kilimani',
    constituency: 'Dagoretti North',
    county: 'Nairobi',
    town: 'Kilimani',
    address: 'Argwings Kodhek Road, Near Yaya Centre',
    latitude: -1.2915,
    longitude: 36.7932,
    type: 'Street',
    popular: true
  },
  {
    id: 'nbo-05',
    label: 'Thika Superhighway, Kasarani',
    ward: 'Roysambu',
    constituency: 'Kasarani',
    county: 'Nairobi',
    town: 'Roysambu / Kasarani',
    address: 'Thika Superhighway, Near TRM & Kasarani Stadium',
    latitude: -1.2215,
    longitude: 36.8831,
    type: 'Major Highway',
    popular: true
  },
  {
    id: 'nbo-06',
    label: 'Ngong Road, Adams Arcade',
    ward: 'Woodley / Kilimani',
    constituency: 'Dagoretti North',
    county: 'Nairobi',
    town: 'Kilimani',
    address: 'Ngong Road, Near Adams Arcade & The Junction Mall',
    latitude: -1.2991,
    longitude: 36.7820,
    type: 'Street'
  },
  {
    id: 'nbo-07',
    label: 'Parklands Road, Westlands',
    ward: 'Parklands',
    constituency: 'Westlands',
    county: 'Nairobi',
    town: 'Parklands',
    address: 'Parklands Road, Near MP Shah Hospital',
    latitude: -1.2621,
    longitude: 36.8190,
    type: 'Street'
  },
  {
    id: 'nbo-08',
    label: 'Jogoo Road, Makadara',
    ward: 'Harambee',
    constituency: 'Makadara',
    county: 'Nairobi',
    town: 'Makadara',
    address: 'Jogoo Road, Near City Stadium & City Cotton',
    latitude: -1.2985,
    longitude: 36.8521,
    type: 'Street'
  },
  {
    id: 'nbo-09',
    label: 'Outer Ring Road, Pipeline / Utawala',
    ward: 'Pipeline',
    constituency: 'Embakasi South',
    county: 'Nairobi',
    town: 'Embakasi',
    address: 'Outer Ring Road, Near Taj Mall / Fedha Junction',
    latitude: -1.3120,
    longitude: 36.8920,
    type: 'Major Highway'
  },
  {
    id: 'nbo-10',
    label: 'Langata Road, Bomas of Kenya',
    ward: 'Karen',
    constituency: 'Langata',
    county: 'Nairobi',
    town: 'Langata',
    address: 'Langata Road, Opposite Bomas of Kenya & Galleria',
    latitude: -1.3250,
    longitude: 36.7810,
    type: 'Street'
  },
  {
    id: 'nbo-11',
    label: 'First Avenue, Eastleigh',
    ward: 'Airbase',
    constituency: 'Kamukunji',
    county: 'Nairobi',
    town: 'Eastleigh',
    address: 'First Avenue, Near BBS Mall & Eastleigh Market',
    latitude: -1.2770,
    longitude: 36.8510,
    type: 'Street'
  },
  {
    id: 'nbo-12',
    label: 'Kiambu Road, Muthaiga / Runda',
    ward: 'Karura',
    constituency: 'Westlands',
    county: 'Nairobi',
    town: 'Muthaiga',
    address: 'Kiambu Road, Near CID HQ & Karura Forest',
    latitude: -1.2380,
    longitude: 36.8320,
    type: 'Major Highway'
  },
  {
    id: 'nbo-13',
    label: 'Gigiri Drive, UNEP Complex',
    ward: 'Karura',
    constituency: 'Westlands',
    county: 'Nairobi',
    town: 'Gigiri',
    address: 'Gigiri Drive, Near United Nations Headquarters',
    latitude: -1.2330,
    longitude: 36.8120,
    type: 'Landmark'
  },
  {
    id: 'nbo-14',
    label: 'South B, Mariakani Estate',
    ward: 'South B',
    constituency: 'Starehe',
    county: 'Nairobi',
    town: 'South B',
    address: 'Kapiti Road, Near South B Shopping Centre',
    latitude: -1.3080,
    longitude: 36.8380,
    type: 'Ward / Suburb'
  },
  {
    id: 'nbo-15',
    label: 'South C, Muimbi Estate',
    ward: 'South C',
    constituency: 'Langata',
    county: 'Nairobi',
    town: 'South C',
    address: 'Muhoho Avenue, Near Bellevue Flyover',
    latitude: -1.3180,
    longitude: 36.8280,
    type: 'Ward / Suburb'
  },
  {
    id: 'nbo-16',
    label: 'Kasarani Mwiki Road',
    ward: 'Kasarani',
    constituency: 'Kasarani',
    county: 'Nairobi',
    town: 'Kasarani',
    address: 'Kasarani-Mwiki Road, Near Sunton Stage',
    latitude: -1.2180,
    longitude: 36.8980,
    type: 'Street'
  },

  // --- MOMBASA COUNTY ---
  {
    id: 'mba-01',
    label: 'Digo Road, Mombasa Island CBD',
    ward: 'Mvita',
    constituency: 'Mvita',
    county: 'Mombasa',
    town: 'Mombasa Town',
    address: 'Digo Road, Near Mackinnon Market & Posta',
    latitude: -4.0620,
    longitude: 39.6670,
    type: 'Street',
    popular: true
  },
  {
    id: 'mba-02',
    label: 'Fidel Odinga Road, Nyali',
    ward: 'Nyali',
    constituency: 'Nyali',
    county: 'Mombasa',
    town: 'Nyali',
    address: 'Fidel Odinga Road, Near Nyali Centre & City Mall',
    latitude: -4.0380,
    longitude: 39.6890,
    type: 'Street',
    popular: true
  },
  {
    id: 'mba-03',
    label: 'Malindi Road, Bamburi Beach',
    ward: 'Bamburi',
    constituency: 'Kisauni',
    county: 'Mombasa',
    town: 'Bamburi',
    address: 'Mombasa-Malindi Highway, Near Haller Park',
    latitude: -4.0020,
    longitude: 39.7120,
    type: 'Major Highway'
  },
  {
    id: 'mba-04',
    label: 'Likoni Ferry Crossing',
    ward: 'Likoni',
    constituency: 'Likoni',
    county: 'Mombasa',
    town: 'Likoni',
    address: 'Likoni Ferry Ramp, Island Side',
    latitude: -4.0820,
    longitude: 39.6610,
    type: 'Landmark'
  },
  {
    id: 'mba-05',
    label: 'Changamwe / Moi Airport Road, Mombasa',
    ward: 'Changamwe',
    constituency: 'Changamwe',
    county: 'Mombasa',
    town: 'Changamwe',
    address: 'Airport Road, Changamwe, Mombasa',
    latitude: -4.0278,
    longitude: 39.6119,
    type: 'Major Highway'
  },
  {
    id: 'mba-06',
    label: 'Kongowea Market & Kisauni, Mombasa',
    ward: 'Kongowea',
    constituency: 'Nyali',
    county: 'Mombasa',
    town: 'Kisauni',
    address: 'Kongowea Market Road, Mombasa North',
    latitude: -4.0326,
    longitude: 39.6836,
    type: 'Ward / Suburb'
  },
  {
    id: 'mba-07',
    label: 'Nkrumah Road & Tudor, Mvita, Mombasa',
    ward: 'Tudor',
    constituency: 'Mvita',
    county: 'Mombasa',
    town: 'Mvita',
    address: 'Nkrumah Road / Tom Mboya Avenue, Mombasa',
    latitude: -4.0547,
    longitude: 39.6636,
    type: 'Street'
  },

  // --- KISUMU COUNTY ---
  {
    id: 'ksm-01',
    label: 'Oginga Odinga Road, Kisumu CBD',
    ward: 'Market Milimani',
    constituency: 'Kisumu Central',
    county: 'Kisumu',
    town: 'Kisumu CBD',
    address: 'Oginga Odinga Road, Near Swan Centre & Bus Park',
    latitude: -0.1020,
    longitude: 34.7520,
    type: 'Street',
    popular: true
  },
  {
    id: 'ksm-02',
    label: 'Kondele Junction, Kisumu-Kakamega Road',
    ward: 'Kondele',
    constituency: 'Kisumu Central',
    county: 'Kisumu',
    town: 'Kondele',
    address: 'Kondele Flyover, Near Kondele Market',
    latitude: -0.0820,
    longitude: 34.7710,
    type: 'Street'
  },

  // --- NAKURU COUNTY ---
  {
    id: 'nkru-01',
    label: 'Kenyatta Avenue, Nakuru CBD',
    ward: 'Biashara',
    constituency: 'Nakuru Town East',
    county: 'Nakuru',
    town: 'Nakuru Town',
    address: 'Kenyatta Avenue, Near Nakuru County Headquarters',
    latitude: -0.2830,
    longitude: 36.0660,
    type: 'Street',
    popular: true
  },
  {
    id: 'nkru-02',
    label: 'Nakuru-Eldoret Highway, Free Area',
    ward: 'Flamingo',
    constituency: 'Nakuru Town East',
    county: 'Nakuru',
    town: 'Free Area',
    address: 'Nakuru-Eldoret Highway, Near Free Area Market',
    latitude: -0.2920,
    longitude: 36.0950,
    type: 'Major Highway'
  },

  // --- UASIN GISHU (ELDORET) ---
  {
    id: 'eld-01',
    label: 'Uganda Road, Eldoret CBD',
    ward: 'Huruma / CBD',
    constituency: 'Turbo',
    county: 'Uasin Gishu',
    town: 'Eldoret Town',
    address: 'Uganda Road, Near Zion Mall & Eldoret Main Bus Park',
    latitude: 0.5180,
    longitude: 35.2720,
    type: 'Major Highway',
    popular: true
  },

  // --- KIAMBU COUNTY ---
  {
    id: 'kmb-01',
    label: 'Commercial Street, Thika CBD',
    ward: 'Township',
    constituency: 'Thika Town',
    county: 'Kiambu',
    town: 'Thika',
    address: 'Commercial Street, Near Ananas Mall',
    latitude: -1.0380,
    longitude: 37.0720,
    type: 'Street'
  },
  {
    id: 'kmb-02',
    label: 'Eastern Bypass, Ruiru Kamakis',
    ward: 'Ruiru',
    constituency: 'Ruiru',
    county: 'Kiambu',
    town: 'Ruiru',
    address: 'Eastern Bypass, Near Kamakis Grill Hub',
    latitude: -1.1520,
    longitude: 36.9620,
    type: 'Major Highway'
  },

  // --- MACHAKOS & KAJIADO ---
  {
    id: 'mks-01',
    label: 'Mombasa Road, Syokimau / Mlolongo',
    ward: 'Syokimau',
    constituency: 'Mavoko',
    county: 'Machakos',
    town: 'Syokimau',
    address: 'Mombasa Road, Near SGR Nairobi Terminus & Gateway Mall',
    latitude: -1.3620,
    longitude: 36.9280,
    type: 'Major Highway',
    popular: true
  },
  {
    id: 'kjd-01',
    label: 'Namanga Road, Kitengela Town',
    ward: 'Kitengela',
    constituency: 'Kajiado East',
    county: 'Kajiado',
    town: 'Kitengela',
    address: 'Namanga Road, Near Kitengela Main Interchange',
    latitude: -1.4780,
    longitude: 36.9580,
    type: 'Street'
  },

  // --- OTHER COUNTIES ---
  {
    id: 'nyi-01',
    label: 'Kimathi Way, Nyeri CBD',
    ward: 'Rware',
    constituency: 'Nyeri Town',
    county: 'Nyeri',
    town: 'Nyeri Town',
    address: 'Kimathi Way, Near Nyeri County Assembly',
    latitude: -0.4210,
    longitude: 36.9480,
    type: 'Street'
  },
  {
    id: 'mru-01',
    label: 'Tom Mboya Street, Meru CBD',
    ward: 'Municipality',
    constituency: 'Imenti North',
    county: 'Meru',
    town: 'Meru Town',
    address: 'Tom Mboya Street, Near Meru Level 5 Hospital',
    latitude: 0.0480,
    longitude: 37.6480,
    type: 'Street'
  },
  {
    id: 'ksi-01',
    label: 'Hospital Road, Kisii CBD',
    ward: 'Township',
    constituency: 'Nyaribari Chache',
    county: 'Kisii',
    town: 'Kisii Town',
    address: 'Hospital Road, Near Kisii Teaching & Referral Hospital',
    latitude: -0.6820,
    longitude: 34.7680,
    type: 'Street'
  },
  {
    id: 'kkam-01',
    label: 'Canon Awori Street, Kakamega CBD',
    ward: 'Sheywe',
    constituency: 'Lurambi',
    county: 'Kakamega',
    town: 'Kakamega Town',
    address: 'Canon Awori Street, Near Muliro Gardens',
    latitude: 0.2830,
    longitude: 34.7520,
    type: 'Street'
  }
];

export function searchKenyanLocations(query: string, filterCounty?: string): LocationSuggestion[] {
  const q = query.trim().toLowerCase();
  
  let matches = KENYAN_LOCATION_SUGGESTIONS;

  if (filterCounty && filterCounty !== 'National' && filterCounty !== 'All') {
    const countyLower = filterCounty.toLowerCase();
    const countyMatches = matches.filter(loc => loc.county.toLowerCase() === countyLower);
    if (countyMatches.length > 0) {
      matches = countyMatches;
    }
  }

  if (!q) {
    return matches.slice(0, 6);
  }

  return matches.filter(loc => {
    return (
      loc.label.toLowerCase().includes(q) ||
      loc.ward.toLowerCase().includes(q) ||
      loc.constituency.toLowerCase().includes(q) ||
      loc.town.toLowerCase().includes(q) ||
      loc.address.toLowerCase().includes(q) ||
      loc.county.toLowerCase().includes(q) ||
      loc.type.toLowerCase().includes(q)
    );
  }).slice(0, 8);
}

// Strict geographic bounds of the Republic of Kenya
export const KENYA_GEO_BOUNDS = {
  minLat: -4.72,
  maxLat: 5.05,
  minLng: 33.90,
  maxLng: 41.91
};

// Inland headquarters / administrative coordinates for all 47 Kenyan counties
export const KENYA_COUNTY_COORDINATES: Record<string, { latitude: number; longitude: number }> = {
  Nairobi: { latitude: -1.2864, longitude: 36.8172 },
  Mombasa: { latitude: -4.0547, longitude: 39.6636 },
  Kisumu: { latitude: -0.0917, longitude: 34.7680 },
  Nakuru: { latitude: -0.3031, longitude: 36.0800 },
  'Uasin Gishu': { latitude: 0.5143, longitude: 35.2698 },
  Kiambu: { latitude: -1.1714, longitude: 36.8356 },
  Machakos: { latitude: -1.5177, longitude: 37.2634 },
  Kilifi: { latitude: -3.6305, longitude: 39.8499 },
  Nyeri: { latitude: -0.4197, longitude: 36.9553 },
  Kisii: { latitude: -0.6817, longitude: 34.7667 },
  Makueni: { latitude: -1.8041, longitude: 37.6203 },
  Kajiado: { latitude: -1.8524, longitude: 36.7768 },
  Narok: { latitude: -1.0783, longitude: 35.8601 },
  Bomet: { latitude: -0.7813, longitude: 35.3416 },
  Kericho: { latitude: -0.3677, longitude: 35.2831 },
  Nandi: { latitude: 0.2039, longitude: 35.1050 },
  'Trans Nzoia': { latitude: 1.0157, longitude: 35.0062 },
  Kakamega: { latitude: 0.2827, longitude: 34.7519 },
  Bungoma: { latitude: 0.5635, longitude: 34.5606 },
  Busia: { latitude: 0.4608, longitude: 34.1115 },
  Siaya: { latitude: 0.0607, longitude: 34.2881 },
  'Homa Bay': { latitude: -0.5273, longitude: 34.4571 },
  Migori: { latitude: -1.0634, longitude: 34.4731 },
  Baringo: { latitude: 0.4919, longitude: 35.7430 },
  Laikipia: { latitude: 0.0167, longitude: 37.0728 },
  Samburu: { latitude: 1.0968, longitude: 36.6980 },
  Turkana: { latitude: 3.1190, longitude: 35.5973 },
  'West Pokot': { latitude: 1.2389, longitude: 35.1119 },
  'Elgeyo Marakwet': { latitude: 0.6703, longitude: 35.5081 },
  Meru: { latitude: 0.0463, longitude: 37.6559 },
  'Tharaka Nithi': { latitude: -0.3332, longitude: 37.6459 },
  Embu: { latitude: -0.5311, longitude: 37.4506 },
  Kitui: { latitude: -1.3670, longitude: 38.0106 },
  Garissa: { latitude: -0.4532, longitude: 39.6461 },
  Wajir: { latitude: 1.7471, longitude: 40.0573 },
  Mandera: { latitude: 3.9366, longitude: 41.8550 },
  Marsabit: { latitude: 2.3284, longitude: 37.9899 },
  Isiolo: { latitude: 0.3556, longitude: 37.5833 },
  'Tana River': { latitude: -1.4998, longitude: 40.0334 },
  Lamu: { latitude: -2.2717, longitude: 40.9020 },
  'Taita Taveta': { latitude: -3.3961, longitude: 38.5561 },
  Kwale: { latitude: -4.1737, longitude: 39.4521 },
  Nyamira: { latitude: -0.5633, longitude: 34.9358 },
  Vihiga: { latitude: 0.0772, longitude: 34.7224 },
  "Murang'a": { latitude: -0.7210, longitude: 37.1526 },
  Kirinyaga: { latitude: -0.5000, longitude: 37.2833 },
  Nyandarua: { latitude: -0.5326, longitude: 36.4533 }
};

function normalizeCountyKey(raw?: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/\bcounty\b/gi, '')
    .replace(/[-’']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  if (!cleaned) return null;

  for (const key of Object.keys(KENYA_COUNTY_COORDINATES)) {
    const normKey = key
      .replace(/[-’']/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
    if (cleaned === normKey || cleaned.includes(normKey) || normKey.includes(cleaned)) {
      return key;
    }
  }
  return null;
}

export function isWithinKenyaBounds(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (Math.abs(lat) < 0.001 && Math.abs(lng) < 0.001) return false; // Null Island guard
  return (
    lat >= KENYA_GEO_BOUNDS.minLat &&
    lat <= KENYA_GEO_BOUNDS.maxLat &&
    lng >= KENYA_GEO_BOUNDS.minLng &&
    lng <= KENYA_GEO_BOUNDS.maxLng
  );
}

export function getCountyCentroid(county?: string): { latitude: number; longitude: number; countyName: string } {
  const matchedKey = normalizeCountyKey(county);
  if (matchedKey) {
    return { ...KENYA_COUNTY_COORDINATES[matchedKey], countyName: matchedKey };
  }
  return { ...KENYA_COUNTY_COORDINATES.Nairobi, countyName: 'Nairobi' };
}

function quickDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function deterministicMicroOffset(seed: string, maxDeg: number): { dLat: number; dLng: number } {
  if (!seed) return { dLat: 0, dLng: 0 };
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const latNorm = ((Math.abs(hash) % 1000) / 1000) * 2 - 1;
  const lngNorm = ((Math.abs((hash >> 10) ^ 0x5a5a) % 1000) / 1000) * 2 - 1;
  return {
    dLat: Number((latNorm * maxDeg).toFixed(5)),
    dLng: Number((lngNorm * maxDeg).toFixed(5))
  };
}

const COMPACT_COUNTIES = new Set(['Mombasa', 'Nairobi', 'Kisumu', 'Vihiga', 'Nyamira', 'Kirinyaga']);

/**
 * Guarantees valid coordinates inside Kenya matching the report's declared location.
 * Fixes Null Island (0, 0), swapped coordinates, out-of-Kenya points, and severe county mismatches.
 */
export function resolveKenyanCoordinates(
  location?: {
    latitude?: unknown;
    longitude?: unknown;
    county?: string;
    constituency?: string;
    ward?: string;
    town?: string;
    address?: string;
  },
  seedId?: string
): { latitude: number; longitude: number; isApproximate: boolean } {
  const rawLat = Number(location?.latitude);
  const rawLng = Number(location?.longitude);

  const declaredCountyKey =
    normalizeCountyKey(location?.county) ||
    normalizeCountyKey(location?.town) ||
    normalizeCountyKey(location?.address);

  // 1. Accept direct coordinates if strictly within Kenya and consistent with declared county
  if (isWithinKenyaBounds(rawLat, rawLng)) {
    if (!declaredCountyKey) {
      return { latitude: Number(rawLat.toFixed(5)), longitude: Number(rawLng.toFixed(5)), isApproximate: false };
    }
    const countyCenter = KENYA_COUNTY_COORDINATES[declaredCountyKey];
    const maxAllowedKm = COMPACT_COUNTIES.has(declaredCountyKey) ? 75 : 320;
    if (quickDistanceKm(rawLat, rawLng, countyCenter.latitude, countyCenter.longitude) <= maxAllowedKm) {
      return { latitude: Number(rawLat.toFixed(5)), longitude: Number(rawLng.toFixed(5)), isApproximate: false };
    }
  }

  // 2. Recover accidentally swapped [lng, lat]
  if (isWithinKenyaBounds(rawLng, rawLat)) {
    if (!declaredCountyKey) {
      return { latitude: Number(rawLng.toFixed(5)), longitude: Number(rawLat.toFixed(5)), isApproximate: false };
    }
    const countyCenter = KENYA_COUNTY_COORDINATES[declaredCountyKey];
    const maxAllowedKm = COMPACT_COUNTIES.has(declaredCountyKey) ? 75 : 320;
    if (quickDistanceKm(rawLng, rawLat, countyCenter.latitude, countyCenter.longitude) <= maxAllowedKm) {
      return { latitude: Number(rawLng.toFixed(5)), longitude: Number(rawLat.toFixed(5)), isApproximate: false };
    }
  }

  // 3. Match specific street/ward/town from KENYAN_LOCATION_SUGGESTIONS
  const textTokens = [location?.address, location?.town, location?.ward, location?.constituency]
    .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
    .map((s) => s.trim().toLowerCase());

  let bestSuggestion: LocationSuggestion | null = null;
  let bestScore = 0;

  if (textTokens.length > 0) {
    const combinedQuery = textTokens.join(' ');
    for (const loc of KENYAN_LOCATION_SUGGESTIONS) {
      if (declaredCountyKey && loc.county.toLowerCase() !== declaredCountyKey.toLowerCase()) {
        continue;
      }
      let score = 0;
      const fields = [loc.town, loc.ward, loc.constituency, loc.label, loc.address].map((f) => f.toLowerCase());
      for (const field of fields) {
        if (!field) continue;
        if (combinedQuery.includes(field)) {
          score += field.length + 10;
        } else {
          for (const token of textTokens) {
            if (token.length >= 3 && field.includes(token)) {
              score += token.length;
            }
          }
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestSuggestion = loc;
      }
    }
  }

  const base = bestSuggestion
    ? { latitude: bestSuggestion.latitude, longitude: bestSuggestion.longitude }
    : declaredCountyKey
      ? KENYA_COUNTY_COORDINATES[declaredCountyKey]
      : KENYA_COUNTY_COORDINATES.Nairobi;

  // Tiny deterministic offset keeps co-located county/town pins clickable without leaving land or Kenya bounds
  const { dLat, dLng } = deterministicMicroOffset(
    seedId || `${location?.county || ''}:${location?.town || ''}:${location?.address || ''}`,
    0.0018
  );

  const clampedLat = Math.max(KENYA_GEO_BOUNDS.minLat, Math.min(KENYA_GEO_BOUNDS.maxLat, base.latitude + dLat));
  const clampedLng = Math.max(KENYA_GEO_BOUNDS.minLng, Math.min(KENYA_GEO_BOUNDS.maxLng, base.longitude + dLng));

  return {
    latitude: Number(clampedLat.toFixed(5)),
    longitude: Number(clampedLng.toFixed(5)),
    isApproximate: true
  };
}

