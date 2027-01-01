import { HOME_JSONLD_DESCRIPTION, SOFTWARE_DESCRIPTION } from './copy';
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
    description: HOME_JSONLD_DESCRIPTION,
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

export function baileyosJsonLd(origin = siteUrl()): JsonLdNode {
  return {
    '@context': 'https://schema.org',
    '@graph': [organizationJsonLd(origin), websiteJsonLd(origin), softwareJsonLd(origin)],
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
  return {
    '@context': 'https://schema.org',
    '@graph': [organizationJsonLd(origin), moonCycleEventJsonLd(origin)],
  };
}

export function jsonLdScript(data: JsonLdNode): string {
  return JSON.stringify(data);
}
