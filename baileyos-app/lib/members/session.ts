import { cookies } from 'next/headers';
import { SUITE_COOKIE } from '@/lib/gate/policy';
import { fetchSuiteUser } from '@/lib/suite/hosted';
import { acceptSuiteSession } from '@/lib/suite/accept';
import { suiteConfig } from '@/lib/suite/verify';
import { linkedInMemberName } from './rules';

export type SuiteMember = {
  subject: string;
  displayName: string;
  identityData: unknown;
};

function bearerOf(req: Request): string {
  return (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
}

function cookieToken(): string {
  try {
    return cookies().get(SUITE_COOKIE)?.value ?? '';
  } catch {
    return '';
  }
}

function markerOf(req: Request): string {
  try {
    return cookies().get('baileyos_suite_signin')?.value ?? '';
  } catch {
    const header = req.headers.get('cookie') || '';
    const match = header.match(/(?:^|;\s*)baileyos_suite_signin=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
  }
}

/** Same LinkedIn suite check as the rest of the suite. Name comes from LinkedIn, not from the client. */
export async function readSuiteMember(req: Request): Promise<SuiteMember | null> {
  const token = bearerOf(req) || cookieToken();
  const config = suiteConfig();
  if (!token || !config) return null;
  const decision = await acceptSuiteSession(token, config, markerOf(req));
  if (!decision.ok) return null;
  const user = await fetchSuiteUser(token, config);
  const identity = user?.identities?.find(item => item.provider === 'linkedin_oidc');
  const identityData = identity?.identity_data ?? null;
  return {
    subject: decision.subject,
    displayName: linkedInMemberName(identityData),
    identityData,
  };
}
