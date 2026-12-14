import { fetchSuiteUser } from '@/lib/suite/hosted';
import { decideSuiteSubject, suiteConfig } from '@/lib/suite/verify';

/** The same LinkedIn suite check the vote and /api/suite routes already use. */
export async function readSuiteSession(token: string): Promise<{ subject: string } | null> {
  const config = suiteConfig();
  if (!config || !token || token.length > 3500) return null;
  const decision = decideSuiteSubject(token, await fetchSuiteUser(token, config));
  if (!decision.ok) return null;
  return { subject: decision.subject };
}
