import { AuthorityInfo, IssueCategory } from '../types.js';
import { NATIONAL_AUTHORITIES, generateAllCountyMinistries } from '../data/initialData.js';

export const ALL_AUTHORITIES: AuthorityInfo[] = [
  ...NATIONAL_AUTHORITIES,
  ...generateAllCountyMinistries()
];

export interface AuthorityMatchContext {
  roadJurisdiction?: 'kenha' | 'kura' | 'kerra' | 'county';
  locationText?: string;
  title?: string;
  description?: string;
  town?: string;
  address?: string;
  ward?: string;
  constituency?: string;
}

export interface RoadAuthorityDetection {
  authority: AuthorityInfo;
  jurisdiction: 'kenha' | 'kura' | 'kerra' | 'county';
  reason: string;
}

const KENHA_KEYWORDS = [
  'highway', 'superhighway', 'bypass', 'expressway', 'mombasa road', 'waiyaki way',
  'thika road', 'thika superhighway', 'uhuru highway', 'southern bypass', 'northern bypass',
  'eastern bypass', 'western bypass', 'langata road',
  'a104', 'a109', 'a1', 'a2', 'a3', 'b1', 'b3', 'c10', 'nakuru highway',
  'eldoret highway', 'kisumu highway', 'naivasha road', 'namanga', 'malindi highway',
  'garissa road', 'dualling', 'flyover', 'interchange', 'trunk road', 'national trunk',
  'class a', 'class b', 'class c', 'major highway', 'corridor', 'dual carriageway'
];

const KURA_KEYWORDS = [
  'street', 'avenue', 'lane', 'drive', 'court', 'close', 'estate', 'cbd', 'city',
  'town center', 'town centre', 'urban', 'traffic light', 'traffic lights', 'traffic signal',
  'pedestrian crossing', 'walkway', 'pavement', 'roundabout', 'market street',
  'commercial center', 'suburb', 'ring road', 'outer ring', 'municipality', 'estate road',
  'plaza', 'shopping center', 'city council', 'urban center', 'ngong road', 'jogoo road',
  'kenyatta avenue', 'moi avenue', 'argwings kodhek', 'limuru road', 'kiambu road',
  'juja road', 'kamiti road', 'kangundo road', 'nkrumah road', 'oginga odinga'
];

const KERRA_KEYWORDS = [
  'rural', 'feeder', 'village', 'access road', 'shamba',
  'constituency road', 'murram', 'dirt road', 'grading', 'bridge crossing',
  'secondary road', 'sub-county road', 'feeder network'
];

const COUNTY_ROAD_KEYWORDS = [
  'county road', 'ward road', 'county works', 'market access', 'estate access'
];

const URBAN_COUNTIES = ['nairobi', 'mombasa', 'kisumu', 'nakuru', 'uasin gishu', 'kiambu'];

/**
 * Intelligent detector for Road Authorities under Kenya Roads Act:
 * - KeNHA: National Trunk Roads, Class S/A/B/C highways, bypasses & expressways
 * - KURA: Urban roads, city streets, municipal avenues, urban ring roads & traffic lights
 * - KeRRA: Rural feeder roads, constituency connectivity networks
 * - County: Local ward & county access roads
 */
export function detectRoadAuthority(
  combinedText: string,
  county: string = 'Nairobi'
): RoadAuthorityDetection {
  const text = (combinedText || '').toLowerCase();
  const cty = (county || 'Nairobi').toLowerCase();

  const kenha = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-01') || ALL_AUTHORITIES[0];
  const kura = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-02') || ALL_AUTHORITIES[1];
  const kerra = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-03') || ALL_AUTHORITIES[2];
  const countyRoads = ALL_AUTHORITIES.find(
    a => a.county?.toLowerCase() === cty && a.department.toLowerCase().includes('roads')
  ) || kura;

  // 1. Check for explicit KeNHA National Trunk / Highway markers
  for (const kw of KENHA_KEYWORDS) {
    if (text.includes(kw)) {
      return {
        authority: kenha,
        jurisdiction: 'kenha',
        reason: `Matched highway marker "${kw}". National highways and major corridors fall under KeNHA.`
      };
    }
  }

  // 2. Check for explicit County / Ward access road markers
  for (const kw of COUNTY_ROAD_KEYWORDS) {
    if (text.includes(kw)) {
      return {
        authority: countyRoads,
        jurisdiction: 'county',
        reason: `Matched county road marker "${kw}". Local ward access roads fall under ${county} County.`
      };
    }
  }

  // 3. Check for explicit KeRRA Rural markers
  for (const kw of KERRA_KEYWORDS) {
    if (text.includes(kw)) {
      return {
        authority: kerra,
        jurisdiction: 'kerra',
        reason: `Matched rural road marker "${kw}". Rural feeder roads fall under KeRRA.`
      };
    }
  }

  // 4. Check for explicit KURA Urban street / traffic lights markers
  for (const kw of KURA_KEYWORDS) {
    if (text.includes(kw)) {
      return {
        authority: kura,
        jurisdiction: 'kura',
        reason: `Matched urban marker "${kw}". City streets and urban avenues fall under KURA.`
      };
    }
  }

  // 5. Default based on county profile
  if (URBAN_COUNTIES.includes(cty)) {
    return {
      authority: kura,
      jurisdiction: 'kura',
      reason: `Located in urban municipality (${county}). Urban roads fall under KURA.`
    };
  }

  // Local county roads fallback for non-trunk roads in devolved counties
  return {
    authority: countyRoads,
    jurisdiction: 'county',
    reason: `Local county road in ${county}. Managed by ${county} County Roads & Public Works.`
  };
}

/**
 * Main authority matching function with full category, county, and statutory mandate intelligence
 */
export function getAuthorityForCategory(
  category: IssueCategory | string,
  county?: string,
  context?: AuthorityMatchContext
): AuthorityInfo {
  const normCategory = (category || '').trim();
  const targetCounty = (county || 'Nairobi').trim();
  const lowerCounty = targetCounty.toLowerCase();

  const kenha = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-01') || ALL_AUTHORITIES[0];
  const kura = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-02') || ALL_AUTHORITIES[1];
  const kerra = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-03') || ALL_AUTHORITIES[2];
  const kplc = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-04') || ALL_AUTHORITIES[3];
  const nema = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-05') || ALL_AUTHORITIES[4];
  const eacc = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-06') || ALL_AUTHORITIES[5];
  const dci = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-07') || ALL_AUTHORITIES[6];
  const ntsa = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-11') || ALL_AUTHORITIES[0];
  const ipoa = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-12') || dci;
  const nlc = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-13') || eacc;
  const childline = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-14') || dci;
  const nps = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-15') || ALL_AUTHORITIES[0];
  const educationMinistry = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-16') || ALL_AUTHORITIES[0];
  const ndmu = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-17') || ALL_AUTHORITIES[0];

  const countyRoads = ALL_AUTHORITIES.find(
    a => a.county?.toLowerCase() === lowerCounty && a.department.toLowerCase().includes('roads')
  ) || kura;

  const countyWater = ALL_AUTHORITIES.find(
    a => a.county?.toLowerCase() === lowerCounty && a.department.toLowerCase().includes('water')
  );

  const countyHealth = ALL_AUTHORITIES.find(
    a => a.county?.toLowerCase() === lowerCounty && a.department.toLowerCase().includes('health')
  );

  const countyEducation = ALL_AUTHORITIES.find(
    a => a.county?.toLowerCase() === lowerCounty && a.department.toLowerCase().includes('education')
  );

  const countyEnvironment = ALL_AUTHORITIES.find(
    a => a.county?.toLowerCase() === lowerCounty && a.department.toLowerCase().includes('water') // Water, Environment dept
  );

  // 1. ROADS, POTHOLES & TRAFFIC LIGHTS (KeNHA / KURA / KeRRA / County Roads)
  if (
    normCategory === 'Pothole' ||
    normCategory === 'Roads' ||
    normCategory === 'Broken Traffic Lights'
  ) {
    if (context?.roadJurisdiction === 'kenha') return kenha;
    if (context?.roadJurisdiction === 'kura') return kura;
    if (context?.roadJurisdiction === 'kerra') return kerra;
    if (context?.roadJurisdiction === 'county') return countyRoads;

    if (normCategory === 'Broken Traffic Lights') {
      const combinedLights = `${context?.locationText || ''} ${context?.title || ''} ${context?.description || ''}`.toLowerCase();
      if (KENHA_KEYWORDS.some((kw) => combinedLights.includes(kw))) return kenha;
      return kura;
    }

    const combinedSearchText = [
      context?.locationText || '',
      context?.town || '',
      context?.address || '',
      context?.title || '',
      context?.description || '',
      context?.ward || '',
      context?.constituency || ''
    ].join(' ');

    const detected = detectRoadAuthority(combinedSearchText, targetCounty);
    return detected.authority;
  }

  // 2. ELECTRICITY / POWER OUTAGES / STREETLIGHTS -> KPLC (or KeNHA for highway corridor lighting)
  if (normCategory === 'Electricity') {
    return kplc;
  }

  if (normCategory === 'Broken Streetlight') {
    const combinedLight = `${context?.locationText || ''} ${context?.town || ''} ${context?.address || ''} ${context?.title || ''} ${context?.description || ''}`.toLowerCase();
    if (['highway', 'superhighway', 'expressway', 'bypass'].some((kw) => combinedLight.includes(kw))) {
      return kenha;
    }
    return kplc;
  }

  // 3. WATER LEAKS & PIPELINE BURSTS -> Specific County Water Utilities
  if (normCategory === 'Water Leak') {
    if (lowerCounty === 'nairobi') {
      const ncwsc = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-08');
      if (ncwsc) return ncwsc;
    }
    if (lowerCounty === 'mombasa') {
      const mowassco = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-09');
      if (mowassco) return mowassco;
    }
    if (lowerCounty === 'kisumu') {
      const kiwasco = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-10');
      if (kiwasco) return kiwasco;
    }
    if (lowerCounty === 'nakuru') {
      const nawassco = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-18');
      if (nawassco) return nawassco;
    }
    if (lowerCounty === 'uasin gishu') {
      const eldowas = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-19');
      if (eldowas) return eldowas;
    }
    if (countyWater) return countyWater;
  }

  // 4. SEWAGE & OPEN DRAINS -> Water & Sanitation Utility or Health Sanitation
  if (normCategory === 'Sewage') {
    if (lowerCounty === 'nairobi') {
      const ncwsc = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-08');
      if (ncwsc) return ncwsc;
    }
    if (lowerCounty === 'mombasa') {
      const mowassco = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-09');
      if (mowassco) return mowassco;
    }
    if (lowerCounty === 'kisumu') {
      const kiwasco = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-10');
      if (kiwasco) return kiwasco;
    }
    if (lowerCounty === 'nakuru') {
      const nawassco = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-18');
      if (nawassco) return nawassco;
    }
    if (lowerCounty === 'uasin gishu') {
      const eldowas = ALL_AUTHORITIES.find(a => a.id === 'auth-nat-19');
      if (eldowas) return eldowas;
    }
    if (countyWater) return countyWater;
    if (countyHealth) return countyHealth;
  }

  // 5. FLOODING & STORM DRAINS -> KeNHA / KURA / County Roads (road drainage) or NDMU (flash floods/disasters)
  if (normCategory === 'Flooding') {
    const combined = `${context?.locationText || ''} ${context?.town || ''} ${context?.address || ''} ${context?.title || ''} ${context?.description || ''}`.toLowerCase();
    if (combined.includes('road') || combined.includes('highway') || combined.includes('culvert') || combined.includes('drain') || combined.includes('street') || combined.includes('bridge')) {
      return detectRoadAuthority(combined, targetCounty).authority;
    }
    return ndmu || countyWater || nema;
  }

  // 6. GARBAGE & ILLEGAL DUMPING -> County Waste Management & NEMA
  if (normCategory === 'Garbage' || normCategory === 'Illegal Dumping') {
    const combined = `${context?.title || ''} ${context?.description || ''}`.toLowerCase();
    if (
      normCategory === 'Illegal Dumping' &&
      (combined.includes('toxic') || combined.includes('river') || combined.includes('factory') || combined.includes('chemical') || combined.includes('medical') || combined.includes('wetland'))
    ) {
      return nema;
    }
    if (combined.includes('toxic') || combined.includes('river') || combined.includes('factory') || combined.includes('chemical')) {
      return nema;
    }
    return countyEnvironment || nema;
  }

  // 7. ENVIRONMENT & POLLUTION -> NEMA
  if (normCategory === 'Environment') {
    return nema;
  }

  // 8. PUBLIC HOSPITALS & HEALTH DISPENSARIES -> County Ministry of Health
  if (normCategory === 'Public Hospital') {
    if (countyHealth) return countyHealth;
  }

  // 9. PUBLIC SCHOOLS & EDUCATION -> Ministry of Education / County Education
  if (normCategory === 'Public School') {
    return educationMinistry || countyEducation || ALL_AUTHORITIES[0];
  }

  // 10. CORRUPTION & GRAFT, BRIBERY, PROCUREMENT FRAUD -> EACC
  if (
    normCategory === 'Corruption & Graft' ||
    normCategory === 'Bribery & Kickbacks' ||
    normCategory === 'Procurement Fraud'
  ) {
    return eacc;
  }

  // 11. LAND GRABBING & PUBLIC PROPERTY THEFT -> National Land Commission (NLC) & EACC
  if (normCategory === 'Land Grabbing') {
    return nlc || eacc;
  }

  // 12. POLICE BRUTALITY & EXTORTION -> Independent Policing Oversight Authority (IPOA)
  if (normCategory === 'Police Brutality & Extortion') {
    return ipoa;
  }

  // 13. SENSITIVE PROTECTION / GBV / DOMESTIC VIOLENCE -> DCI Anti-Human Trafficking & Gender Desk
  if (
    normCategory === 'Sexual Assault & GBV' ||
    normCategory === 'Domestic Violence'
  ) {
    return dci;
  }

  // 14. CHILD ABUSE & EXPLOITATION -> Childline Kenya (116)
  if (normCategory === 'Child Abuse & Protection') {
    return childline;
  }

  // 15. HUMAN TRAFFICKING -> DCI Transnational Crime Desk
  if (normCategory === 'Human Trafficking') {
    return dci;
  }

  // 16. PUBLIC SAFETY & CRIME -> NTSA (for road transport/safety) or National Police Service HQ
  if (normCategory === 'Public Safety') {
    const safetyText = `${context?.title || ''} ${context?.description || ''} ${context?.locationText || ''}`.toLowerCase();
    if (
      safetyText.includes('traffic') ||
      safetyText.includes('matatu') ||
      safetyText.includes('psv') ||
      safetyText.includes('speed bump') ||
      safetyText.includes('speeding') ||
      safetyText.includes('accident') ||
      safetyText.includes('road sign') ||
      safetyText.includes('zebra crossing')
    ) {
      return ntsa;
    }
    return nps;
  }

  // 17. OTHER / GENERAL CIVIC ISSUE -> Context-based smart analysis
  const otherText = `${context?.title || ''} ${context?.description || ''} ${context?.locationText || ''}`.toLowerCase();
  if (otherText.includes('water') || otherText.includes('pipe') || otherText.includes('tap') || otherText.includes('maji')) {
    if (countyWater) return countyWater;
  }
  if (otherText.includes('stima') || otherText.includes('power') || otherText.includes('blackout') || otherText.includes('electricity') || otherText.includes('transformer')) {
    return kplc;
  }
  if (otherText.includes('hospital') || otherText.includes('clinic') || otherText.includes('daktari') || otherText.includes('medicine')) {
    if (countyHealth) return countyHealth;
  }
  if (otherText.includes('police') || otherText.includes('cop') || otherText.includes('bribe')) {
    return ipoa;
  }
  if (otherText.includes('land') || otherText.includes('shamba') || otherText.includes('plot')) {
    return nlc;
  }
  if (otherText.includes('school') || otherText.includes('shule') || otherText.includes('teacher')) {
    return educationMinistry;
  }

  // County Executive fallback
  const countyGovernance = ALL_AUTHORITIES.find(
    a => a.county?.toLowerCase() === lowerCounty && a.department.toLowerCase().includes('governance')
  );
  if (countyGovernance) return countyGovernance;

  const countyMatch = ALL_AUTHORITIES.find(
    a => a.county?.toLowerCase() === lowerCounty
  );

  return countyMatch || ALL_AUTHORITIES[0];
}

/**
 * Statutory explanation & official hotline guidance for any reported category
 */
export function getCategoryAuthorityGuidance(
  category: IssueCategory | string,
  county: string = 'Nairobi'
): {
  statutoryAgency: string;
  statutoryMandate: string;
  legalAct: string;
  hotline: string;
  badge: string;
  icon: string;
} {
  const norm = (category || '').trim();
  const cty = county || 'Nairobi';

  switch (norm) {
    case 'Pothole':
    case 'Roads':
      return {
        statutoryAgency: 'KeNHA (Highways) & KURA (City Roads)',
        statutoryMandate: 'Management, reconstruction and routine maintenance of Kenyan road networks.',
        legalAct: 'Kenya Roads Act No. 2 of 2007',
        hotline: '+254 20 495 4000 / +254 20 801 3844',
        badge: 'Roads & Highways',
        icon: '🛣️'
      };
    case 'Broken Traffic Lights':
      return {
        statutoryAgency: 'Kenya Urban Roads Authority (KURA)',
        statutoryMandate: 'Installation, synchronization and repairs of urban traffic signals and pedestrian crossings.',
        legalAct: 'Kenya Roads Act (Urban Road Infrastructure)',
        hotline: '+254 20 801 3844',
        badge: 'Urban Traffic Systems',
        icon: '🚦'
      };
    case 'Electricity':
    case 'Broken Streetlight':
      return {
        statutoryAgency: 'Kenya Power and Lighting Company (KPLC)',
        statutoryMandate: 'Transmission grid reliability, transformer faults, emergency power restoration and streetlights.',
        legalAct: 'Energy Act 2019',
        hotline: '97771 / +254 703 070 707',
        badge: 'National Power Grid',
        icon: '⚡'
      };
    case 'Water Leak':
      return {
        statutoryAgency: cty.toLowerCase() === 'nairobi' ? 'Nairobi City Water & Sewerage Company (NCWSC)' : `${cty} County Water Services Directorate`,
        statutoryMandate: 'Municipal clean water pipeline maintenance, burst repairs and continuous supply distribution.',
        legalAct: 'Water Act 2016 & County Governments Act',
        hotline: '+254 703 080 500',
        badge: 'Water Utilities',
        icon: '💧'
      };
    case 'Sewage':
      return {
        statutoryAgency: cty.toLowerCase() === 'nairobi' ? 'NCWSC Sewerage Maintenance Unit' : `${cty} County Water & Sanitation Company`,
        statutoryMandate: 'Sewer trunk line unblocking, wastewater management and public sanitation hygiene.',
        legalAct: 'Public Health Act (Cap 242) & Water Act 2016',
        hotline: '+254 703 080 500',
        badge: 'Sewerage & Sanitation',
        icon: '🚰'
      };
    case 'Garbage':
    case 'Illegal Dumping':
      return {
        statutoryAgency: `${cty} County Waste Management & NEMA`,
        statutoryMandate: 'Municipal solid waste collection, dumpsite decommissioning and environmental sanitation.',
        legalAct: 'Sustainable Waste Management Act 2022',
        hotline: '+254 724 253 398',
        badge: 'Waste Management',
        icon: '🗑️'
      };
    case 'Environment':
      return {
        statutoryAgency: 'National Environment Management Authority (NEMA)',
        statutoryMandate: 'Pollution control, industrial effluent discharge oversight, river basin protection and noise regulation.',
        legalAct: 'Environmental Management and Co-ordination Act (EMCA 1999)',
        hotline: '+254 724 253 398',
        badge: 'Environmental Protection',
        icon: '🌿'
      };
    case 'Flooding':
      return {
        statutoryAgency: 'National Disaster Management Unit (NDMU / NDOC)',
        statutoryMandate: 'Flash flood mitigation, culvert emergency clearance and public disaster rescue response.',
        legalAct: 'National Disaster Risk Management Policy',
        hotline: '+254 20 221 2386',
        badge: 'Disaster Relief',
        icon: '🌊'
      };
    case 'Public Hospital':
      return {
        statutoryAgency: `${cty} County Ministry of Health Services & Sanitation`,
        statutoryMandate: 'Public health dispensaries, level 4/5 hospitals, medical supply availability and facility maintenance.',
        legalAct: 'Health Act 2017 & Fourth Schedule of the Constitution',
        hotline: '+254 20 271 7077',
        badge: 'Public Healthcare',
        icon: '🏥'
      };
    case 'Public School':
      return {
        statutoryAgency: 'Ministry of Education - Basic Education Directorate',
        statutoryMandate: 'Public primary and secondary school classrooms, infrastructure safety, capitation and learning standards.',
        legalAct: 'Basic Education Act No. 14 of 2013',
        hotline: '+254 20 331 8581',
        badge: 'Basic Education',
        icon: '🏫'
      };
    case 'Corruption & Graft':
    case 'Bribery & Kickbacks':
    case 'Procurement Fraud':
      return {
        statutoryAgency: 'Ethics and Anti-Corruption Commission (EACC)',
        statutoryMandate: 'Investigation of bribery, public funds embezzlement, tender manipulation and state officer misconduct.',
        legalAct: 'Anti-Corruption and Economic Crimes Act 2003',
        hotline: '+254 722 201 118',
        badge: 'Anti-Corruption Oversight',
        icon: '⚖️'
      };
    case 'Land Grabbing':
      return {
        statutoryAgency: 'National Land Commission (NLC) & EACC',
        statutoryMandate: 'Investigation of unlawful public land alienation, encroachment on schools/roads, and fraudulent title revocations.',
        legalAct: 'National Land Commission Act 2012 & Land Act 2012',
        hotline: '+254 20 271 8050',
        badge: 'Public Land Protection',
        icon: '📜'
      };
    case 'Police Brutality & Extortion':
      return {
        statutoryAgency: 'Independent Policing Oversight Authority (IPOA)',
        statutoryMandate: 'Civilian investigation of police brutality, extrajudicial actions, extortion, harassment and abuse of power.',
        legalAct: 'IPOA Act No. 35 of 2011',
        hotline: '1559 (Toll-Free)',
        badge: 'Civilian Police Oversight',
        icon: '🛡️'
      };
    case 'Sexual Assault & GBV':
    case 'Domestic Violence':
      return {
        statutoryAgency: 'DCI Anti-Human Trafficking & Gender Desk',
        statutoryMandate: 'Confidential emergency protection, forensic investigations and direct legal-medical survivor routing.',
        legalAct: 'Protection Against Domestic Violence Act 2015 & Sexual Offences Act',
        hotline: '1195 (GBV Toll-Free) / 0800 722 203',
        badge: 'Gender Protection',
        icon: '🔒'
      };
    case 'Child Abuse & Protection':
      return {
        statutoryAgency: 'Childline Kenya (National Helpline 116) & DCI Child Unit',
        statutoryMandate: 'Rescue, immediate social welfare intervention and legal protection of minors from neglect or exploitation.',
        legalAct: 'Children Act 2022',
        hotline: '116 (Toll-Free Helpline)',
        badge: 'Child Protection Desk',
        icon: '🧒'
      };
    case 'Human Trafficking':
      return {
        statutoryAgency: 'DCI Transnational Organized Crime & Human Trafficking Unit',
        statutoryMandate: 'Detection, victim intercept and dismantling of forced labor and trafficking cartels.',
        legalAct: 'Counter-Trafficking in Persons Act 2010',
        hotline: '0800 722 203',
        badge: 'Anti-Trafficking Desk',
        icon: '🚨'
      };
    case 'Public Safety':
      return {
        statutoryAgency: 'National Police Service (Kenya Police Service HQ)',
        statutoryMandate: 'Public crime response, perimeter safety patrols, anti-vandalism enforcement and 24/7 security.',
        legalAct: 'National Police Service Act 2011',
        hotline: '999 / 112 / 911',
        badge: 'National Security',
        icon: '👮'
      };
    default:
      return {
        statutoryAgency: `${cty} County Executive Headquarters`,
        statutoryMandate: 'Sub-county administration and coordination of devolved public amenities.',
        legalAct: 'County Governments Act 2012',
        hotline: '+254 700 000 000',
        badge: 'County Administration',
        icon: '🏛️'
      };
  }
}

// 3-day Auto-Delete policy applies strictly to Resolved/Closed cases after resolution
export const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

export function isResolvedReportExpired(report: any, now = Date.now()): boolean {
  if (report?.status !== 'Resolved' && report?.status !== 'Closed') {
    return false;
  }
  const timestampSource = report?.resolutionDetails?.resolvedAt || report?.updatedAt;
  if (!timestampSource) return false;
  const resolvedTimestamp = new Date(timestampSource).getTime();
  return Number.isFinite(resolvedTimestamp) && (now - resolvedTimestamp) > THREE_DAYS_MS;
}

export function filterActiveReports(reports: any[]): any[] {
  const now = Date.now();
  return reports.filter((report) => !isResolvedReportExpired(report, now));
}
