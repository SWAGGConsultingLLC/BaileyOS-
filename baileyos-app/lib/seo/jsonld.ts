import { catalogForPath } from './catalog';
import { FISH_DESCRIPTION, FISH_TITLE, HOME_DESCRIPTION, SOFTWARE_DESCRIPTION } from './copy';
import { ORGANIZATION_NAME, ORGANIZATION_URL, PUBLIC_PLACE, absoluteUrl, siteUrl } from './site';

export type JsonLdNode = Record<string, unknown>;

export function organizationJsonLd(origin = siteUrl()): JsonLdNode {
  return {
    '@type': 'Organization',
    '@id': `${origin}/#organization`,
    name: ORGANIZATION_NAME,
    url: ORGANIZATION_URL,
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Grand Junction',
      addressRegion: 'CO',
      addressCountry: 'US',
    },
    areaServed: PUBLIC_PLACE,
  };
}

export function websiteJsonLd(origin = siteUrl()): JsonLdNode {
  return {
    '@type': 'WebSite',
    '@id': `${origin}/#website`,
    name: 'BaileyOS',
    url: absoluteUrl('/', origin),
    description: HOME_DESCRIPTION,
    publisher: { '@id': `${origin}/#organization` },
    inLanguage: 'en-US',
  };
}

export function softwareJsonLd(origin = siteUrl()): JsonLdNode {
  return {
    '@type': 'SoftwareApplication',
    '@id': `${origin}/#baileyos`,
    name: 'BaileyOS',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    url: absoluteUrl('/', origin),
    description: SOFTWARE_DESCRIPTION,
    publisher: { '@id': `${origin}/#organization` },
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };
}

export function breadcrumbJsonLd(path: string, origin = siteUrl()): JsonLdNode | null {
  const entry = catalogForPath(path);
  if (!entry) return null;
  const pageUrl = absoluteUrl(path, origin);
  return {
    '@type': 'BreadcrumbList',
    '@id': `${pageUrl}#breadcrumb`,
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'BaileyOS',
        item: absoluteUrl('/', origin),
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: entry.category,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: entry.title,
        item: pageUrl,
      },
    ],
  };
}

export function baileyosJsonLd(origin = siteUrl(), path = '/'): JsonLdNode {
  const crumbs = breadcrumbJsonLd(path, origin);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      organizationJsonLd(origin),
      websiteJsonLd(origin),
      softwareJsonLd(origin),
      ...(crumbs ? [crumbs] : []),
    ],
  };
}

export function fishGameJsonLd(origin = siteUrl()): JsonLdNode {
  const pageUrl = absoluteUrl('/fish', origin);
  const crumbs = breadcrumbJsonLd('/fish', origin);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      organizationJsonLd(origin),
      {
        '@type': 'VideoGame',
        '@id': `${pageUrl}#game`,
        name: 'Signal Fish',
        alternateName: FISH_TITLE,
        description: FISH_DESCRIPTION,
        url: pageUrl,
        genre: 'Memory game',
        playMode: 'https://schema.org/SinglePlayer',
        applicationCategory: 'Game',
        operatingSystem: 'Web',
        gamePlatform: 'Web browser',
        isAccessibleForFree: true,
        publisher: { '@id': `${origin}/#organization` },
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
      ...(crumbs ? [crumbs] : []),
    ],
  };
}

export function signalArkJsonLd(origin = siteUrl()): JsonLdNode {
  const crumbs = breadcrumbJsonLd('/signal-ark', origin);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      organizationJsonLd(origin),
      websiteJsonLd(origin),
      ...(crumbs ? [crumbs] : []),
    ],
  };
}

export function moonCycleEventJsonLd(origin = siteUrl()): JsonLdNode {
  const gateUrl = absoluteUrl('/gate', origin);
  return {
    '@type': 'Event',
    '@id': `${gateUrl}#free-moon-cycle`,
    name: 'BaileyOS free moon cycle',
    description:
      'BaileyOS is free for everyone, fully interactive, from January 1 through January 28, 2027.',
    startDate: '2027-01-01',
    endDate: '2027-01-28',
    eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
    eventStatus: 'https://schema.org/EventScheduled',
    location: {
      '@type': 'VirtualLocation',
      url: gateUrl,
    },
    organizer: { '@id': `${origin}/#organization` },
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
      url: gateUrl,
      validFrom: '2026-12-29',
      validThrough: '2027-01-28',
    },
  };
}

export function gateJsonLd(origin = siteUrl()): JsonLdNode {
  const crumbs = breadcrumbJsonLd('/gate', origin);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      organizationJsonLd(origin),
      moonCycleEventJsonLd(origin),
      ...(crumbs ? [crumbs] : []),
    ],
  };
}

export function jsonLdScript(data: JsonLdNode): string {
  return JSON.stringify(data);
}
