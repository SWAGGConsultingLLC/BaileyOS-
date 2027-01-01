import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { SUITE_COOKIE } from '@/lib/gate/policy';
import { readSuiteSession } from '@/lib/gate/session';
import { AGE_GATE_COOKIE, ageGateCookieOpen } from './agePass';
import {
  RESTORED_PAGE_FILES,
  RESTORED_PAGE_TITLES,
  isRestoredPage,
  type RestoredPagePath,
} from './catalog';
import { restoredContentDocument, restoredLockDocument } from './render';

const PRIVATE = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'private, no-store',
  'x-robots-tag': 'noindex',
};

function readSource(path: RestoredPagePath): string {
  return readFileSync(join(process.cwd(), 'data/restored-pages', RESTORED_PAGE_FILES[path]), 'utf8');
}

export async function serveRestoredPage(pathname: string): Promise<Response> {
  if (!isRestoredPage(pathname)) {
    return new NextResponse('Not found', { status: 404, headers: PRIVATE });
  }
  const title = RESTORED_PAGE_TITLES[pathname];
  const ageOpen = await ageGateCookieOpen(cookies().get(AGE_GATE_COOKIE)?.value);
  const token = cookies().get(SUITE_COOKIE)?.value ?? '';
  const marker = cookies().get('baileyos_suite_signin')?.value ?? '';
  const session = token ? await readSuiteSession(token, marker) : null;
  if (!ageOpen || !session) {
    return new NextResponse(restoredLockDocument(pathname, title), { status: 200, headers: PRIVATE });
  }
  const kind = pathname.endsWith('.sql') ? 'sql' : 'markdown';
  return new NextResponse(restoredContentDocument(pathname, title, readSource(pathname), kind), {
    status: 200,
    headers: PRIVATE,
  });
}
