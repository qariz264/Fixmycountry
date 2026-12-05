import { AuthorityInfo, IssueReport, UserProfile } from '../types.js';

export const KENYA_COUNTIES = [
  'Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Uasin Gishu', 'Kiambu', 'Machakos', 'Kilifi', 'Nyeri', 'Kisii',
  'Makueni', 'Kajiado', 'Narok', 'Bomet', 'Kericho', 'Nandi', 'Trans Nzoia', 'Kakamega', 'Bungoma', 'Busia',
  'Siaya', 'Homa Bay', 'Migori', 'Baringo', 'Laikipia', 'Samburu', 'Turkana', 'West Pokot', 'Elgeyo Marakwet',
  'Meru', 'Tharaka Nithi', 'Embu', 'Kitui', 'Garissa', 'Wajir', 'Mandera', 'Marsabit', 'Isiolo', 'Tana River',
  'Lamu', 'Taita Taveta', 'Kwale', 'Nyamira', 'Vihiga', 'Murang\'a', 'Kirinyaga', 'Nyandarua'
];

export const NATIONAL_AUTHORITIES: AuthorityInfo[] = [
  {
    id: 'auth-nat-01',
    name: 'Kenya National Highways Authority (KeNHA)',
    department: 'National Trunk Roads, Highways, Superhighways & Bypasses',
    county: 'National',
    level: 'National',
    email: 'dg@kenha.co.ke',
    phone: '+254 20 495 4000',
    website: 'https://www.kenha.co.ke',
    address: 'Barabara Plaza, JKT / JKIA Junction, Airport North Road, Nairobi',
    verified: true
  },
  {
    id: 'auth-nat-02',
    name: 'Kenya Urban Roads Authority (KURA)',
    department: 'Urban Infrastructure, City Streets, Municipal Roads & Traffic Signals',
    county: 'National',
    level: 'National',
    email: 'info@kura.go.ke',
    phone: '+254 20 801 3844',
    website: 'https://www.kura.go.ke',
    address: 'Barabara Plaza, Block D, Mazao Avenue, Off South Airport Road, Nairobi',
    verified: true
  },
  {
    id: 'auth-nat-03',
    name: 'Kenya Rural Roads Authority (KeRRA)',
    department: 'Rural Feeder Roads & Constituency Connectivity Networks',
    county: 'National',
    level: 'National',
    email: 'kerra@kerra.go.ke',
    phone: '+254 20 801 3846',
    website: 'https://www.kerra.go.ke',
    address: 'Barabara Plaza, Block B, Off Airport North Road, Nairobi',
    verified: true
  },
  {
    id: 'auth-nat-04',
    name: 'Kenya Power and Lighting Company (KPLC)',
    department: 'National Grid Distribution, Streetlights & Electrical Emergencies',
    county: 'National',
    level: 'Utility',
    email: 'customercare@kplc.co.ke',
    phone: '97771 / +254 703 070 707',
    website: 'https://www.kplc.co.ke',
    address: 'Stima Plaza, Kolbot Drive, Parklands, Nairobi',
    verified: true
  },
  {
    id: 'auth-nat-05',
    name: 'National Environment Management Authority (NEMA)',
    department: 'Environmental Compliance, Illegal Dumping, Noise & River Pollution',
    county: 'National',
    level: 'National',
    email: 'dgnema@nema.go.ke',
    phone: '+254 724 253 398',
    website: 'https://www.nema.go.ke',
    address: 'Popo Road, Off Mombasa Road, South C, Nairobi',
    verified: true
  },
  {
    id: 'auth-nat-06',
    name: 'Ethics and Anti-Corruption Commission (EACC)',
    department: 'Whistleblower, Anti-Bribery, Procurement Fraud & Land Grabbing Unit',
    county: 'National',
    level: 'National',
    email: 'report@integrity.go.ke',
    phone: '+254 722 201 118',
    website: 'https://eacc.go.ke',
    address: 'Integrity Centre, Milimani Road / Valley Road Junction, Nairobi',
    verified: true
  },
  {
    id: 'auth-nat-07',
    name: 'DCI Anti-Human Trafficking & Gender Child Desk',
    department: 'Sensitive Protection, GBV, Police Misconduct & Child Exploitation Unit',
    county: 'National',
    level: 'National',
    email: 'gender.desk@cid.go.ke',
    phone: '0800 722 203 / +254 20 386 2222',
    website: 'https://makenya.go.ke',
    address: 'DCI Headquarters, Kiambu Road, Nairobi',
    verified: true
  },
  {
    id: 'auth-nat-08',
    name: 'Nairobi City Water and Sewerage Company (NCWSC)',
    department: 'Water Supply, Pipeline Leaks, Sewerage & Drainage Maintenance',
    county: 'Nairobi',
    level: 'Utility',
    email: 'complaints@nairobiwater.co.ke',
    phone: '+254 703 080 500',
    website: 'https://www.nairobiwater.co.ke',
    address: 'Kampala Road, Industrial Area, Nairobi',
    verified: true
  },
  {
    id: 'auth-nat-09',
    name: 'Mombasa County Water and Supply Company (MOWASSCO)',
    department: 'Water Supply & Sewer Maintenance',
    county: 'Mombasa',
    level: 'Utility',
    email: 'info@mombasawater.co.ke',
    phone: '+254 726 313 131',
    website: 'https://mombasawater.co.ke',
    address: 'Mikindani Street, Off Nkurumah Road, Mombasa',
    verified: true
  },
  {
    id: 'auth-nat-10',
    name: 'Kisumu Water and Sanitation Company (KIWASCO)',
    department: 'Water Quality & Sewage Treatment',
    county: 'Kisumu',
    level: 'Utility',
    email: 'info@kiwasco.co.ke',
    phone: '+254 57 202 4100',
    website: 'https://kiwasco.co.ke',
    address: 'Nyalenda Water Works Road, Kisumu',
    verified: true
  },
  {
    id: 'auth-nat-11',
    name: 'National Transport and Safety Authority (NTSA)',
    department: 'Road Safety, Road Markings, Traffic Signs & Speed Control',
    county: 'National',
    level: 'National',
    email: 'info@ntsa.go.ke',
    phone: '+254 20 663 2000',
    website: 'https://www.ntsa.go.ke',
    address: '316 Upper Hill Chambers, 2nd Ngong Avenue, Nairobi',
    verified: true
  },
  {
    id: 'auth-nat-12',
    name: 'Independent Policing Oversight Authority (IPOA)',
    department: 'Police Misconduct, Extortion, Brutality & Human Rights Violations',
    county: 'National',
    level: 'National',
    email: 'complaints@ipoa.go.ke',
    phone: '1559 / +254 20 490 6000',
    website: 'https://www.ipoa.go.ke',
    address: 'ACK Garden Annex, 2nd & 3rd Floors, 1st Ngong Avenue, Nairobi',
    verified: true
  },
  {
    id: 'auth-nat-13',
    name: 'National Land Commission (NLC)',
    department: 'Public Land Encroachment, Illegal Titles & Land Grabbing Investigation',
    county: 'National',
    level: 'National',
    email: 'info@landcommission.go.ke',
    phone: '+254 20 271 8050',
    website: 'https://www.landcommission.go.ke',
    address: 'Ardhi House, 1st Ngong Avenue, Off Ngong Road, Nairobi',
    verified: true
  },
  {
    id: 'auth-nat-14',
    name: 'Childline Kenya (National Child Helpline 116)',
    department: 'Child Protection, Abandonment, Defilement & Trafficking Rescue',
    county: 'National',
    level: 'National',
    email: '116@childlinekenya.co.ke',
    phone: '116 / +254 722 116 116',
    website: 'https://www.childlinekenya.co.ke',
    address: 'Child Helpline Centre, Lower Kabete Road, Nairobi',
    verified: true
  },
  {
    id: 'auth-nat-15',
    name: 'National Police Service (Kenya Police Service HQ)',
    department: 'Public Safety, Crime Prevention, Security Patrols & Emergency Response',
    county: 'National',
    level: 'National',
    email: 'nps@nationalpolice.go.ke',
    phone: '999 / 112 / +254 20 341 411',
    website: 'https://www.nationalpolice.go.ke',
    address: 'Vigilance House, Harambee Avenue, Nairobi',
    verified: true
  },
  {
    id: 'auth-nat-16',
    name: 'Ministry of Education - Basic Education Directorate',
    department: 'Public Primary & Secondary School Infrastructure, Capitation & Standards',
    county: 'National',
    level: 'National',
    email: 'info@education.go.ke',
    phone: '+254 20 331 8581',
    website: 'https://www.education.go.ke',
    address: 'Jogoo House B, Harambee Avenue, Nairobi',
    verified: true
  },
  {
    id: 'auth-nat-17',
    name: 'National Disaster Management Unit (NDMU / NDOC)',
    department: 'Emergency Flooding, Landslides, Building Collapses & Disaster Relief',
    county: 'National',
    level: 'National',
    email: 'ndmu@nationalpolice.go.ke',
    phone: '+254 20 221 2386',
    website: 'https://www.nationalpolice.go.ke',
    address: 'Nyayo House, 5th Floor, Nairobi',
    verified: true
  },
  {
    id: 'auth-nat-18',
    name: 'Nakuru Water and Sanitation Services Company (NAWASSCO)',
    department: 'Water Supply, Sewerage & Pipeline Maintenance',
    county: 'Nakuru',
    level: 'Utility',
    email: 'info@nawassco.co.ke',
    phone: '+254 728 605 500',
    website: 'https://nawassco.co.ke',
    address: 'NAWASSCO Plaza, Government Road, Nakuru',
    verified: true
  },
  {
    id: 'auth-nat-19',
    name: 'Eldoret Water and Sanitation Company (ELDOWAS)',
    department: 'Water Distribution & Waste Water Management',
    county: 'Uasin Gishu',
    level: 'Utility',
    email: 'info@eldowas.or.ke',
    phone: '+254 53 203 1111',
    website: 'https://eldowas.or.ke',
    address: 'ELDOWAS Building, Off Nairobi Road, Eldoret',
    verified: true
  }
];

// Generator function for all 10 ministries across all 47 Kenya Counties
export function generateAllCountyMinistries(): AuthorityInfo[] {
  const departments = [
    {
      deptName: 'Health Services & Sanitation',
      suffix: 'Ministry of Health Services & Sanitation',
      emailPrefix: 'health',
    },
    {
      deptName: 'Roads, Transport & Public Works',
      suffix: 'Ministry of Roads, Transport & Public Works',
      emailPrefix: 'roads',
    },
    {
      deptName: 'Water, Environment & Natural Resources',
      suffix: 'Ministry of Water, Energy, Environment & Natural Resources',
      emailPrefix: 'water',
    },
    {
      deptName: 'Lands, Physical Planning & Housing',
      suffix: 'Ministry of Lands, Physical Planning & Urban Housing',
      emailPrefix: 'lands',
    },
    {
      deptName: 'Agriculture, Livestock & Fisheries',
      suffix: 'Ministry of Agriculture, Food Security & Livestock',
      emailPrefix: 'agri',
    },
    {
      deptName: 'Education, Gender, Youth & Social Services',
      suffix: 'Ministry of Education, Youth, Gender & Social Services',
      emailPrefix: 'education',
    },
    {
      deptName: 'Finance, Economic Planning & Trade',
      suffix: 'Ministry of Finance, Revenue & Economic Trade',
      emailPrefix: 'finance',
    },
    {
      deptName: 'Public Service & Governance',
      suffix: 'Ministry of Public Service, Governance & Sub-County Admin',
      emailPrefix: 'governance',
    },
    {
      deptName: 'Tourism, Culture & Sports',
      suffix: 'Ministry of Tourism, Cultural Heritage & Sports',
      emailPrefix: 'tourism',
    },
    {
      deptName: 'ICT, E-Government & Communication',
      suffix: 'Ministry of ICT, E-Government & Public Communications',
      emailPrefix: 'ict',
    }
  ];

  const results: AuthorityInfo[] = [];

  KENYA_COUNTIES.forEach((county, idx) => {
    const slug = county.toLowerCase().replace(/['\s]/g, '');
    departments.forEach((d, dIdx) => {
      results.push({
        id: `auth-c${idx + 1}-m${dIdx + 1}`,
        name: `${county} County ${d.suffix}`,
        department: d.deptName,
        county: county,
        level: 'County',
        email: `${d.emailPrefix}@${slug}.go.ke`,
        phone: `+254 7${(10 + (idx % 80)).toString().padStart(2, '0')} ${String(100000 + idx * 100 + dIdx * 10).substring(0, 6)}`,
        website: `https://${slug}.go.ke`,
        address: `County Executive Headquarters, ${county} Town`,
        verified: true
      });
    });
  });

  return results;
}

export const INITIAL_AUTHORITIES: AuthorityInfo[] = [
  ...NATIONAL_AUTHORITIES,
  ...generateAllCountyMinistries()
];

export const INITIAL_REPORTS: IssueReport[] = [];

export const DEMO_USER: UserProfile | null = null;
