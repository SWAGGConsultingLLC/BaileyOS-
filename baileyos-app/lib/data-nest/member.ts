import { fetchSuiteUser } from '@/lib/suite/hosted';
import { decideSuiteSubject, suiteConfig } from '@/lib/suite/verify';

/** Data Nest uses the same LinkedIn OAuth session check as the suite gate. A confirmed email is not enough. */
export async function memberId(req: Request): Promise<{ ok: true; id: string } | { ok: false; response: Response }> {
  const header = req.headers.get('authorization') || '';
  const token = header.replace(/^Bearer\s+/i, '').trim();
  const config = suiteConfig();
  if (!token || !config) {
    return { ok: false, response: Response.json({ error: 'Sign in is required.', code: 'auth' }, { status: 401 }) };
  }
  try {
    const decision = decideSuiteSubject(token, await fetchSuiteUser(token, config));
    if (!decision.ok) {
      return { ok: false, response: Response.json({ error: 'Sign in is required.', code: 'auth' }, { status: 401 }) };
    }
    return { ok: true, id: decision.subject };
  } catch {
    return { ok: false, response: Response.json({ error: 'Sign in is required.', code: 'auth' }, { status: 401 }) };
  }
}
