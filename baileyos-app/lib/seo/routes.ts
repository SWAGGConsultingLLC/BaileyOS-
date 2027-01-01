/** Public Next.js routes that return HTTP 200 with no sign-in redirect. */

export const PUBLIC_INDEXABLE_PATHS = [
  '/',
  '/gate',
  '/moon',
  '/canon',
  '/age-gate',
  '/drone',
  '/brewing',
  '/brew/mission',
  '/brew/q/001',
  '/signal-ark',
  '/data-nest',
  '/fish',
] as const;

export const ROBOTS_ALLOW = [
  '/',
  '/gate',
  '/moon',
  '/age-gate',
  '/drone',
  '/brewing',
  '/canon',
  '/brew/mission',
  '/brew/q/',
  '/signal-ark',
  '/signal-ark/',
  '/data-nest',
  '/fish',
  '/fish/',
] as const;

export const ROBOTS_DISALLOW = [
  '/suite',
  '/oasis',
  '/launch',
  '/data-nest/verify',
  '/landing-stone',
  '/ui-view',
  '/steward',
  '/signal-ark/steward',
  '/mission-control',
  '/living-archive',
  '/members',
  '/messages',
  '/README.md',
  '/docs',
  '/supabase',
] as const;

export const DEAD_ROBOTS_PATHS = ['/brew', '/ark', '/mission-control/ark-dashboard'] as const;
