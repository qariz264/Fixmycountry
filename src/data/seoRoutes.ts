export const CANONICAL_ORIGIN = 'https://www.fixmycountry.co.ke';

export type RouteTabId =
  | 'landing'
  | 'feed'
  | 'map'
  | 'directory'
  | 'analytics'
  | 'how-it-works'
  | 'about'
  | 'anonymous'
  | 'terms'
  | 'admin';

export const TAB_TO_PATH: Record<string, string> = {
  home: '/',
  landing: '/',
  feed: '/feed',
  map: '/map',
  directory: '/directory',
  analytics: '/analytics',
  'how-it-works': '/how-it-works',
  about: '/about',
  anonymous: '/anonymous',
  terms: '/terms',
  admin: '/admin'
};

export interface RouteSeoMeta {
  tab: RouteTabId;
  path: string;
  title: string;
  titleSw: string;
  description: string;
  schemaType: 'WebApplication' | 'CollectionPage' | 'AboutPage' | 'WebPage';
  heading: string;
  subtitle: string;
  paragraphs: string[];
  highlights: string[];
  changefreq?: 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly';
  priority?: string;
  noIndex?: boolean;
}

export const ROUTE_SEO_META: Record<RouteTabId, RouteSeoMeta> = {
  landing: {
    tab: 'landing',
    path: '/',
    title: 'FixMyCountry Kenya – Report Civic & Infrastructure Issues',
    titleSw: 'FixMyCountry Kenya – Ripoti Kero za Miundombinu',
    description:
      'Report broken roads, water leaks, and power outages across all 47 Kenyan counties, route formal complaints, and verify repairs.',
    schemaType: 'WebApplication',
    heading: 'Report. Track. Improve Public Infrastructure Across Kenya.',
    subtitle:
      'FixMyCountry connects citizens across all 47 Kenyan counties with responsible county and national authorities.',
    paragraphs: [
      'Document road damage, burst water pipes, power outages, blocked drainage, and public service failures with photo evidence and GPS coordinates.',
      'Our routing engine matches each issue to the responsible Kenyan agency—such as KeNHA, KURA, KeRRA, KPLC, county water utilities, or oversight bodies—and prepares formal bilingual complaints.'
    ],
    highlights: [
      'Free public civic reporting with optional anonymity across all 47 counties',
      'GPS and EXIF location matching confined strictly within Kenyan boundaries',
      'Photo-verified issue resolution tracking and national civic analytics'
    ],
    changefreq: 'daily',
    priority: '1.0'
  },
  feed: {
    tab: 'feed',
    path: '/feed',
    title: 'Public Civic Issue Feed | FixMyCountry Kenya',
    titleSw: 'Ripoti za Umma | FixMyCountry Kenya',
    description:
      'Browse verified citizen infrastructure reports, county authority updates, and public repair progress across all 47 counties in Kenya.',
    schemaType: 'CollectionPage',
    heading: 'Public Civic Issue Feed',
    subtitle:
      'Live citizen-submitted infrastructure, utility, sanitation, and public safety reports across Kenya.',
    paragraphs: [
      'Filter verified public reports by Kenyan county, category, urgency, or status—from newly logged road hazards to repairs confirmed with after-fix photo proof.',
      'Community upvotes and local observations help prioritize high-impact defects affecting residents, schools, clinics, and commuters.'
    ],
    highlights: [
      'Filter across all 47 Kenyan counties and civic infrastructure categories',
      'Upvote impacted roads, water lines, streetlights, and drainage systems',
      'Inspect after-repair verification photos before public cases close'
    ],
    changefreq: 'hourly',
    priority: '0.9'
  },
  map: {
    tab: 'map',
    path: '/map',
    title: 'Interactive Kenya Issue Map | FixMyCountry',
    titleSw: 'Ramani ya Kero Kenya | FixMyCountry',
    description:
      'Explore live geo-located road hazards, water leaks, and civic infrastructure reports pinned across all 47 Kenyan counties on one map.',
    schemaType: 'WebApplication',
    heading: 'Interactive Kenya Civic Issue Map',
    subtitle:
      'Geo-located public infrastructure defects mapped across all 47 Kenyan counties.',
    paragraphs: [
      'Zoom into Nairobi, Mombasa, Kisumu, Nakuru, Eldoret, and rural wards to inspect active civic reports pinned strictly within Kenyan geographic borders.',
      'Click any county or report marker to view exact location details, assigned authority, severity level, and repair progress.'
    ],
    highlights: [
      'Interactive Leaflet map bounded strictly to Kenya’s 47 counties',
      'Color-coded severity and resolution status pins for roads, water, and power',
      'County-level zoom and instant report inspection'
    ],
    changefreq: 'daily',
    priority: '0.9'
  },
  directory: {
    tab: 'directory',
    path: '/directory',
    title: 'Kenyan Authorities Directory | FixMyCountry',
    titleSw: 'Orodha ya Mamlaka Kenya | FixMyCountry',
    description:
      'Find official Kenyan county departments, KeNHA, KURA, KeRRA, water utilities, and oversight contacts to escalate civic infrastructure issues.',
    schemaType: 'CollectionPage',
    heading: 'Kenyan Authorities & Agencies Directory',
    subtitle:
      'Verified contact directory of national agencies, road authorities, utilities, and county departments.',
    paragraphs: [
      'Quickly identify which public institution holds statutory responsibility for national highways, urban roads, rural feeder roads, electricity, water supply, healthcare, or oversight.',
      'Access official emails, emergency hotlines, and jurisdiction details for KeNHA, KURA, KeRRA, Kenya Power, NEMA, EACC, IPOA, and all 47 county governments.'
    ],
    highlights: [
      'National roads, water, energy, environment, and anti-corruption contacts',
      'County-by-county public works and emergency service routing',
      'Direct jurisdiction matching for formal citizen complaints'
    ],
    changefreq: 'weekly',
    priority: '0.8'
  },
  analytics: {
    tab: 'analytics',
    path: '/analytics',
    title: 'National Civic Analytics | FixMyCountry Kenya',
    titleSw: 'Takwimu za Kitaifa | FixMyCountry Kenya',
    description:
      'Track national civic resolution rates, category trends, and county government response performance across Kenya with live public analytics.',
    schemaType: 'WebApplication',
    heading: 'National Civic Transparency Analytics',
    subtitle:
      'Real-time performance metrics on reported defects, escalation volumes, and verified repairs across Kenya.',
    paragraphs: [
      'Measure how quickly county departments and national utilities respond to citizen infrastructure reports.',
      'Review breakdowns by issue category, county coverage, severity distribution, and verified resolution rate derived strictly from submitted records.'
    ],
    highlights: [
      'Live county-by-county reporting and resolution benchmarks',
      'Category trends covering roads, water, power, waste, and public safety',
      'Transparent public metrics with zero fabricated filler data'
    ],
    changefreq: 'daily',
    priority: '0.8'
  },
  'how-it-works': {
    tab: 'how-it-works',
    path: '/how-it-works',
    title: 'How FixMyCountry Works | Civic Reporting Guide',
    titleSw: 'Jinsi FixMyCountry Inavyofanya Kazi | Mwongozo',
    description:
      'Learn how to snap infrastructure issues, select anonymity, route formal complaints to Kenyan agencies, and verify completed public repairs.',
    schemaType: 'WebPage',
    heading: 'How FixMyCountry Works',
    subtitle:
      'A four-step civic workflow turning citizen observations into routed complaints and verified repairs.',
    paragraphs: [
      'Step 1: Snap a photo and pin your Kenyan county and ward—GPS coordinates can be extracted automatically from photo EXIF metadata or picked on the map without signing up.',
      'Step 2 & 3: Choose public attribution, anonymous posting, or confidential whistleblower protection, then route the matched complaint to the responsible authority.',
      'Step 4: Cases only close after an after-repair photo is uploaded and verified.'
    ],
    highlights: [
      'No mandatory account required to submit or track public civic issues',
      'Automatic agency matching across Kenyan national and county authorities',
      'Bilingual English and Kiswahili workflow with photo-verified closures'
    ],
    changefreq: 'monthly',
    priority: '0.8'
  },
  about: {
    tab: 'about',
    path: '/about',
    title: 'About FixMyCountry Kenya & Data Protection',
    titleSw: 'Kuhusu FixMyCountry Kenya na Ulinzi wa Data',
    description:
      'Discover FixMyCountry Kenya’s independent civic mission, Kenyan Data Protection Act alignment, evidence integrity, and citizen privacy rules.',
    schemaType: 'AboutPage',
    heading: 'About FixMyCountry Kenya',
    subtitle:
      'Independent civic transparency built for accountable public infrastructure and safer citizen reporting across all 47 counties.',
    paragraphs: [
      'FixMyCountry is an independent Kenyan civic platform enabling residents to document broken roads, water leaks, power outages, sanitation failures, and governance concerns with verifiable photo evidence.',
      'We design privacy into every workflow: you never need an account to file a public report, sensitive disclosures are isolated from public feeds, and citizen data is never sold or shared with brokers.'
    ],
    highlights: [
      'Aligned with Kenya Data Protection principles and minimal data collection',
      'Three privacy tiers: attributed public, anonymous public, and confidential non-public',
      'Strict evidence integrity requiring after-repair photo verification before closure'
    ],
    changefreq: 'monthly',
    priority: '0.7'
  },
  anonymous: {
    tab: 'anonymous',
    path: '/anonymous',
    title: 'Confidential Whistleblower Portal | FixMyCountry',
    titleSw: 'Lango la Ripoti za Siri | FixMyCountry',
    description:
      'Submit confidential whistleblower, anti-corruption, GBV, or safety reports securely with a private CONF tracking code and zero public exposure.',
    schemaType: 'WebPage',
    heading: 'Confidential & Whistleblower Portal',
    subtitle:
      'Protected non-public channel for corruption disclosures, police misconduct, GBV, and child safety reports.',
    paragraphs: [
      'High-sensitivity disclosures are isolated from the public feed, interactive map, and search listings so reporters remain protected.',
      'Every confidential submission generates a private tracking token (CONF-XXXXXX) allowing you to check progress or respond securely without revealing your identity.'
    ],
    highlights: [
      'Strict isolation from public feeds, maps, and search results',
      'Automatic scrubbing of reporter identity for whistleblower filings',
      'Private CONF tracking token and Kenyan emergency helpline guidance (999, 112, 116, 1195)'
    ],
    changefreq: 'monthly',
    priority: '0.7'
  },
  terms: {
    tab: 'terms',
    path: '/terms',
    title: 'Terms, Conditions & Privacy | FixMyCountry',
    titleSw: 'Masharti, Vigezo na Faragha | FixMyCountry',
    description:
      'Read FixMyCountry Kenya’s terms of service, citizen privacy protections, confidential reporting rules, and evidence retention policies.',
    schemaType: 'WebPage',
    heading: 'Terms, Conditions & Privacy Policy',
    subtitle:
      'Clear civic platform rules, citizen privacy guarantees, evidence handling, and safety disclaimers.',
    paragraphs: [
      'These terms govern public infrastructure reporting, anonymous disclosures, confidential whistleblower cases, and community verification on FixMyCountry Kenya.',
      'Uploaded evidence remains visible during active resolution and for a short public verification window after repair confirmation, while confidential filings remain hidden from public feeds.'
    ],
    highlights: [
      'Transparent evidence retention and 3-day post-resolution verification window',
      'Prohibition of defamatory fabrication, harassment, or personal doxxing',
      'Direct Kenyan emergency contact notice (999, 112, 116, 1195) for immediate danger'
    ],
    changefreq: 'monthly',
    priority: '0.5'
  },
  admin: {
    tab: 'admin',
    path: '/admin',
    title: 'Admin Moderation Console | FixMyCountry',
    titleSw: 'Dashibodi ya Msimamizi | FixMyCountry',
    description:
      'Authorized FixMyCountry Kenya moderation console for verifying civic reports and reviewing community updates.',
    schemaType: 'WebPage',
    heading: 'Admin Moderation Console',
    subtitle: 'Restricted administrative console for authorized FixMyCountry moderators.',
    paragraphs: [
      'Authorized platform administrators sign in to verify submitted civic reports, moderate spam, and confirm resolution evidence.'
    ],
    highlights: ['Restricted administrative access only'],
    noIndex: true
  }
};

export const PUBLIC_INDEXABLE_ROUTES: RouteSeoMeta[] = Object.values(ROUTE_SEO_META).filter(
  (route) => !route.noIndex
);

export function normalizePathname(pathname: string): string {
  const withoutQuery = (pathname || '/').split('?')[0].split('#')[0];
  const collapsed = withoutQuery.replace(/\/+/g, '/');
  const trimmed = collapsed.length > 1 ? collapsed.replace(/\/+$/, '') : collapsed;
  return trimmed || '/';
}

export function getTabFromPathname(pathname: string): RouteTabId {
  const normalized = normalizePathname(pathname);
  const match = Object.entries(TAB_TO_PATH).find(
    ([tab, path]) => tab !== 'home' && path === normalized
  );
  return (match ? match[0] : 'landing') as RouteTabId;
}

export function getSeoMetaForPath(pathname: string): RouteSeoMeta {
  const tab = getTabFromPathname(pathname);
  return ROUTE_SEO_META[tab] || ROUTE_SEO_META.landing;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildJsonLd(meta: RouteSeoMeta, canonicalUrl: string): string {
  const graph: Record<string, unknown>[] = [];

  if (meta.schemaType === 'WebApplication') {
    graph.push({
      '@type': 'WebApplication',
      name: meta.tab === 'landing' ? 'FixMyCountry Kenya' : meta.title,
      alternateName: 'FixMyCountry',
      url: canonicalUrl,
      applicationCategory: 'GovernmentService',
      operatingSystem: 'All',
      inLanguage: ['en', 'sw'],
      areaServed: {
        '@type': 'Country',
        name: 'Kenya'
      },
      description: meta.description,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'KES'
      }
    });
  } else {
    graph.push({
      '@type': meta.schemaType,
      name: meta.title,
      url: canonicalUrl,
      inLanguage: ['en', 'sw'],
      description: meta.description,
      isPartOf: {
        '@type': 'WebSite',
        name: 'FixMyCountry Kenya',
        url: `${CANONICAL_ORIGIN}/`
      }
    });
  }

  if (meta.path !== '/' && !meta.noIndex) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: `${CANONICAL_ORIGIN}/`
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: meta.heading,
          item: canonicalUrl
        }
      ]
    });
  }

  const payload = {
    '@context': 'https://schema.org',
    '@graph': graph
  };

  return JSON.stringify(payload, null, 2).replace(/<\/script/gi, '<\\/script');
}

function buildPrerenderedRootHtml(meta: RouteSeoMeta): string {
  const navLinks = [
    { href: '/', label: 'Home' },
    { href: '/feed', label: 'Public Feed' },
    { href: '/anonymous', label: 'Whistleblower' },
    { href: '/map', label: 'Interactive Map' },
    { href: '/directory', label: 'Authority Directory' },
    { href: '/analytics', label: 'Analytics' },
    { href: '/how-it-works', label: 'How It Works' },
    { href: '/about', label: 'About Us' }
  ];

  const footerLinks = [
    { href: '/feed', label: 'Public Feed' },
    { href: '/map', label: 'Interactive Map' },
    { href: '/directory', label: 'Authority Directory' },
    { href: '/analytics', label: 'Civic Analytics' },
    { href: '/how-it-works', label: 'How It Works' },
    { href: '/anonymous', label: 'Confidential Reporting' },
    { href: '/about', label: 'About Us' },
    { href: '/terms', label: 'Terms & Conditions' }
  ];

  const headerNavHtml = navLinks
    .map(
      (item) =>
        `<a href="${item.href}" class="px-2.5 py-1.5 rounded-lg text-xs font-bold ${
          item.href === meta.path
            ? 'bg-teal-50 text-teal-800 border border-teal-200/60'
            : 'text-slate-600 hover:text-slate-900'
        }">${escapeHtml(item.label)}</a>`
    )
    .join('');

  const paragraphsHtml = meta.paragraphs
    .map((p) => `<p class="text-base text-slate-600 leading-relaxed">${escapeHtml(p)}</p>`)
    .join('');

  const highlightsHtml = meta.highlights
    .map((item) => `<li class="text-sm text-slate-700">${escapeHtml(item)}</li>`)
    .join('');

  const footerNavHtml = footerLinks
    .map(
      (item) =>
        `<a href="${item.href}" class="text-xs text-slate-600 hover:text-teal-700 hover:underline">${escapeHtml(
          item.label
        )}</a>`
    )
    .join('');

  return `<div id="root"><!--prerender-start--><div class="min-h-screen flex flex-col bg-slate-50 text-slate-900"><header class="border-b border-slate-200 bg-white"><div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4"><a href="/" class="font-bold text-xl tracking-tight text-slate-900">FixMy<span class="text-teal-600">Country</span></a><nav aria-label="Primary navigation" class="hidden lg:flex items-center gap-1">${headerNavHtml}</nav></div></header><main class="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12 space-y-6"><h1 class="text-3xl sm:text-4xl font-bold font-serif text-slate-900">${escapeHtml(
    meta.heading
  )}</h1><p class="text-lg text-slate-700 font-medium">${escapeHtml(
    meta.subtitle
  )}</p><div class="space-y-4">${paragraphsHtml}</div><ul class="list-disc pl-5 space-y-2 pt-2">${highlightsHtml}</ul></main><footer class="border-t border-slate-200 bg-white"><div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"><a href="/" class="font-extrabold text-teal-800 font-serif text-base">FixMyCountry Kenya</a><nav aria-label="Footer navigation" class="flex flex-wrap gap-x-5 gap-y-2">${footerNavHtml}</nav></div></footer></div><!--prerender-end--></div>`;
}

export function applyRouteSeoToHtml(baseHtml: string, pathname: string): string {
  const meta = getSeoMetaForPath(pathname);
  const canonicalUrl = `${CANONICAL_ORIGIN}${meta.path}`;
  const robotsValue = meta.noIndex
    ? 'noindex, nofollow'
    : 'index, follow, max-image-preview:large';
  const escapedTitle = escapeHtml(meta.title);
  const escapedDesc = escapeHtml(meta.description);
  const escapedUrl = escapeHtml(canonicalUrl);
  const jsonLd = buildJsonLd(meta, canonicalUrl);
  const rootMarkup = buildPrerenderedRootHtml(meta);

  let html = baseHtml;

  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapedTitle}</title>`);

  html = html.replace(
    /<meta\s+name="description"[\s\S]*?\/?>/i,
    `<meta name="description" content="${escapedDesc}" />`
  );

  html = html.replace(
    /<meta\s+name="robots"[\s\S]*?\/?>/i,
    `<meta name="robots" content="${robotsValue}" />`
  );

  html = html.replace(
    /<link\s+rel="canonical"[\s\S]*?\/?>/i,
    `<link rel="canonical" href="${escapedUrl}" />`
  );

  html = html.replace(
    /<meta\s+property="og:url"[\s\S]*?\/?>/i,
    `<meta property="og:url" content="${escapedUrl}" />`
  );

  html = html.replace(
    /<meta\s+property="og:title"[\s\S]*?\/?>/i,
    `<meta property="og:title" content="${escapedTitle}" />`
  );

  html = html.replace(
    /<meta\s+property="og:description"[\s\S]*?\/?>/i,
    `<meta property="og:description" content="${escapedDesc}" />`
  );

  if (/<meta\s+name="twitter:url"[\s\S]*?\/?>/i.test(html)) {
    html = html.replace(
      /<meta\s+name="twitter:url"[\s\S]*?\/?>/i,
      `<meta name="twitter:url" content="${escapedUrl}" />`
    );
  } else {
    html = html.replace(
      /(<meta\s+name="twitter:card"[\s\S]*?\/?>)/i,
      `$1\n    <meta name="twitter:url" content="${escapedUrl}" />`
    );
  }

  html = html.replace(
    /<meta\s+name="twitter:title"[\s\S]*?\/?>/i,
    `<meta name="twitter:title" content="${escapedTitle}" />`
  );

  html = html.replace(
    /<meta\s+name="twitter:description"[\s\S]*?\/?>/i,
    `<meta name="twitter:description" content="${escapedDesc}" />`
  );

  html = html.replace(
    /<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
    `<script type="application/ld+json">\n${jsonLd}\n    </script>`
  );

  if (/<div\s+id="root">\s*<!--prerender-start-->[\s\S]*?<!--prerender-end-->\s*<\/div>/i.test(html)) {
    html = html.replace(
      /<div\s+id="root">\s*<!--prerender-start-->[\s\S]*?<!--prerender-end-->\s*<\/div>/i,
      rootMarkup
    );
  } else {
    html = html.replace(/<div\s+id="root">\s*<\/div>/i, rootMarkup);
  }

  return html;
}
