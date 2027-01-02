/** Production keeps this wording when LinkedIn is genuinely unavailable. */
export const LINKEDIN_UNAVAILABLE_NOTICE = 'LinkedIn sign-in is not available right now. Use email instead.';

/** Preview and other non-production copies use this so a missing LinkedIn key does not look like an outage. */
export const LINKEDIN_TEST_COPY_NOTICE = 'Sign-in is off in this test copy.';

/**
 * Vercel sets VERCEL_ENV on the server. The home page is a client component, so
 * NEXT_PUBLIC_VERCEL_ENV is the value the browser can read when that public copy is present.
 */
export function vercelDeploymentEnv(env: NodeJS.Dict<string> = process.env): string {
  return (env.VERCEL_ENV || env.NEXT_PUBLIC_VERCEL_ENV || '').trim();
}

/** Non-production deployments say sign-in is off. Production keeps the existing unavailable notice. */
export function linkedInUnavailableNotice(env?: NodeJS.Dict<string>): string {
  return vercelDeploymentEnv(env) === 'production'
    ? LINKEDIN_UNAVAILABLE_NOTICE
    : LINKEDIN_TEST_COPY_NOTICE;
}
