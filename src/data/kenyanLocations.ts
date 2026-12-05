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
