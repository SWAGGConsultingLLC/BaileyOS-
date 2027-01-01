import { cookies } from 'next/headers';
import { SUITE_COOKIE } from '@/lib/gate/policy';
import { readSuiteSession } from '@/lib/gate/session';
import { signalArkDocument } from '@/lib/signal-ark/pageHtml';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function signedIn(): Promise<boolean> {
  try {
    const token = cookies().get(SUITE_COOKIE)?.value ?? '';
    const marker = cookies().get('baileyos_suite_signin')?.value ?? '';
    if (!token) return false;
    return (await readSuiteSession(token, marker)) !== null;
  } catch {
    return false;
  }
}

export async function GET() {
  const html = signalArkDocument().replace(
    '</body>',
    `<script>window.ARK_SIGNED_IN=${(await signedIn()) ? 'true' : 'false'};</script></body>`,
  );
  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex',
    },
  });
}
