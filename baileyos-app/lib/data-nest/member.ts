import { acceptSuiteSession } from '@/lib/suite/accept';
import { markerFromCookieHeader } from '@/lib/suite/marker';
import { suiteConfig } from '@/lib/suite/verify';

/** Data Nest uses the same LinkedIn session check as the suite gate. A confirmed email is not enough. */
export async function memberId(req: Request): Promise<{ ok: true; id: string } | { ok: false; response: Response }> {
  const header = req.headers.get('authorization') || '';
  const token = header.replace(/^Bearer\s+/i, '').trim();
  const config = suiteConfig();
  if (!token || !config) {
    return { ok: false, response: Response.json({ error: 'Sign in is required.', code: 'auth' }, { status: 401 }) };
  }
  try {
    const decision = await acceptSuiteSession(token, config, markerFromCookieHeader(req.headers.get('cookie')));
    if (!decision.ok) {
      return { ok: false, response: Response.json({ error: 'Sign in is required.', code: 'auth' }, { status: 401 }) };
    }
    return { ok: true, id: decision.subject };
  } catch {
    return { ok: false, response: Response.json({ error: 'Sign in is required.', code: 'auth' }, { status: 401 }) };
  }
}
