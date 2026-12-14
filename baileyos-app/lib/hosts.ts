/** Hosts this app will answer as. Adding enter.swaggconsulting.com here does not publish DNS. */

const BUILT_IN_HOSTS = [
  'baileyos-app.vercel.app',
  '360degreebrewing.swaggconsulting.com',
  'enter.swaggconsulting.com',
];

export const FALLBACK_ORIGIN = 'https://360degreebrewing.swaggconsulting.com';

const HOST = /^[a-z0-9.-]+\.[a-z]{2,}$/;

export function appHosts(extra = process.env.NEXT_PUBLIC_APP_HOSTS): Set<string> {
  const hosts = new Set(BUILT_IN_HOSTS);
  for (const raw of (extra ?? '').split(',')) {
    const host = raw.trim().toLowerCase().replace(/:\d+$/, '');
    if (!HOST.test(host) || host.includes('..')) continue;
    hosts.add(host);
  }
  return hosts;
}

/** Canonical origin for a request host. An unknown host stays on the brewing origin. */
export function originForHost(hostHeader: string | null | undefined, extra?: string): string {
  const host = (hostHeader || '').split(',')[0].trim().toLowerCase().replace(/:\d+$/, '');
  return appHosts(extra).has(host) ? `https://${host}` : FALLBACK_ORIGIN;
}
