import { cookies } from 'next/headers';
import { SUITE_COOKIE } from '@/lib/gate/policy';
import { readSuiteSession } from '@/lib/gate/session';

export async function fishMemberOf() {
  const token = cookies().get(SUITE_COOKIE)?.value ?? '';
  const marker = cookies().get('baileyos_suite_signin')?.value ?? '';
  if (!token) return null;
  const session = await readSuiteSession(token, marker);
  if (!session) return null;
  return session;
}
