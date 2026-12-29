import { cookies } from 'next/headers';
import { SUITE_COOKIE } from '@/lib/gate/policy';
import { readSuiteSession } from '@/lib/gate/session';
import { fetchSuiteUser } from '@/lib/suite/hosted';
import { suiteConfig } from '@/lib/suite/verify';
import { linkedInMemberName } from '@/lib/members/rules';
import { MOON_PROGRESS_COOKIE, readMoonProgressCookie, type MoonProgress } from './progress';

export type MoonMember = {
  subject: string;
  displayName: string;
  identityData: unknown;
  progress: MoonProgress;
};

export async function readMoonMember(): Promise<MoonMember | null> {
  const token = cookies().get(SUITE_COOKIE)?.value ?? '';
  const marker = cookies().get('baileyos_suite_signin')?.value ?? '';
  if (!token) return null;
  const session = await readSuiteSession(token, marker);
  if (!session) return null;
  const config = suiteConfig();
  const user = config ? await fetchSuiteUser(token, config) : null;
  const identity = user?.identities?.find(item => item.provider === 'linkedin_oidc');
  const identityData = identity?.identity_data ?? null;
  const cookie = cookies().get(MOON_PROGRESS_COOKIE)?.value ?? '';
  return {
    subject: session.subject,
    displayName: linkedInMemberName(identityData),
    identityData,
    progress: await readMoonProgressCookie(session.subject, cookie),
  };
}
