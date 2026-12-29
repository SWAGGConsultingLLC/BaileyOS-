import { acceptSuiteSession } from '@/lib/suite/accept';
import { suiteConfig } from '@/lib/suite/verify';

/** The same LinkedIn suite check the vote and /api/suite routes already use. */
export async function readSuiteSession(token: string, marker?: string | null): Promise<{ subject: string } | null> {
  const config = suiteConfig();
  if (!config || !token || token.length > 3500) return null;
  const decision = await acceptSuiteSession(token, config, marker);
  if (!decision.ok) return null;
  return { subject: decision.subject };
}
