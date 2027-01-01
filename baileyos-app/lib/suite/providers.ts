/**
 * Optional 360° Brewing sign-in providers.
 * LinkedIn stays on unless NEXT_PUBLIC_AUTH_LINKEDIN is 0.
 * Google, X, and Facebook stay hidden until the owner sets the matching flag to 1.
 */

export const SUITE_LINKEDIN_PROVIDER = 'linkedin_oidc';
export const SUITE_GOOGLE_PROVIDER = 'google';
export const SUITE_X_PROVIDER = 'x';
export const SUITE_FACEBOOK_PROVIDER = 'facebook';

export const SUITE_OAUTH_PROVIDERS = [
  SUITE_GOOGLE_PROVIDER,
  SUITE_X_PROVIDER,
  SUITE_LINKEDIN_PROVIDER,
  SUITE_FACEBOOK_PROVIDER,
] as const;

export type SuiteOauthProvider = (typeof SUITE_OAUTH_PROVIDERS)[number];

/** Older X identities on Auth may still be stored as twitter. */
export const SUITE_MEMBER_PROVIDERS = new Set<string>([
  ...SUITE_OAUTH_PROVIDERS,
  'twitter',
]);

export const SUITE_PROVIDER_SCOPES: Record<SuiteOauthProvider, string | undefined> = {
  google: 'openid email profile',
  x: undefined,
  linkedin_oidc: 'openid profile email',
  facebook: 'email',
};

export const SUITE_PROVIDER_LABEL: Record<SuiteOauthProvider, string> = {
  google: 'Sign in with Google',
  x: 'Sign in with X',
  linkedin_oidc: 'Sign in with LinkedIn',
  facebook: 'Sign in with Facebook',
};

export type AuthFlagEnv = {
  NEXT_PUBLIC_AUTH_GOOGLE?: string;
  NEXT_PUBLIC_AUTH_X?: string;
  NEXT_PUBLIC_AUTH_LINKEDIN?: string;
  NEXT_PUBLIC_AUTH_FACEBOOK?: string;
};

function flagOn(value: string | undefined, defaultOn: boolean): boolean {
  if (value == null || value.trim() === '') return defaultOn;
  const cleaned = value.trim().toLowerCase();
  if (cleaned === '0' || cleaned === 'false' || cleaned === 'off') return false;
  return cleaned === '1' || cleaned === 'true' || cleaned === 'on';
}

export function isSuiteOauthProvider(value: unknown): value is SuiteOauthProvider {
  return typeof value === 'string' && (SUITE_OAUTH_PROVIDERS as readonly string[]).includes(value);
}

export function isSuiteMemberProvider(value: unknown): boolean {
  return typeof value === 'string' && SUITE_MEMBER_PROVIDERS.has(value);
}

export function canonicalMemberProvider(value: string): SuiteOauthProvider | null {
  if (value === 'twitter') return SUITE_X_PROVIDER;
  return isSuiteOauthProvider(value) ? value : null;
}

/** Buttons the gate may show. LinkedIn stays available unless the owner turns it off. */
export function enabledAuthProviders(env: AuthFlagEnv | NodeJS.ProcessEnv = process.env): SuiteOauthProvider[] {
  const enabled: SuiteOauthProvider[] = [];
  if (flagOn(env.NEXT_PUBLIC_AUTH_GOOGLE, false)) enabled.push(SUITE_GOOGLE_PROVIDER);
  if (flagOn(env.NEXT_PUBLIC_AUTH_X, false)) enabled.push(SUITE_X_PROVIDER);
  if (flagOn(env.NEXT_PUBLIC_AUTH_LINKEDIN, true)) enabled.push(SUITE_LINKEDIN_PROVIDER);
  if (flagOn(env.NEXT_PUBLIC_AUTH_FACEBOOK, false)) enabled.push(SUITE_FACEBOOK_PROVIDER);
  return enabled;
}

export function providerButtonLabel(provider: SuiteOauthProvider, kind: 'sign-in' | 'check-in' = 'sign-in'): string {
  if (kind === 'check-in') {
    if (provider === 'google') return 'Check in with Google';
    if (provider === 'x') return 'Check in with X';
    if (provider === 'facebook') return 'Check in with Facebook';
    return 'Check in with LinkedIn';
  }
  return SUITE_PROVIDER_LABEL[provider];
}
