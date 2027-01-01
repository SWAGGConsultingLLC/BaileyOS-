import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { stewardReportAccess } from '../steward/report.ts';
import {
  CANON_VISIT_NOTE,
  handleCanonTotal,
  handleCanonVisit,
  isCanonVisitOrigin,
  last28DaysByDay,
  parseCanonVisitBody,
  publicBookTotals,
  type CanonVisitStore,
} from './visit.ts';

const ROOT = new URL('../../', import.meta.url);

function read(rel: string): string {
  return readFileSync(new URL(rel, ROOT), 'utf8');
}

function memoryStore(seed?: Partial<{ recorded: string[] }>): CanonVisitStore & { recorded: string[] } {
  const recorded = seed?.recorded ?? [];
  return {
    recorded,
    async record(category) { recorded.push(category); },
    async totals() { return { canon_reader: 2, canon_app: 3, canon_download: 1 }; },
    async since() { return '2027-01-01'; },
    async recent() {
      return [
        { category: 'canon_reader', createdAt: '2027-01-01T12:00:00.000Z' },
        { category: 'canon_app', createdAt: '2027-01-01T13:00:00.000Z' },
      ];
    },
    async earlierByBook() {
      return [
        { book: 'Genesis', count: 13 },
        { book: 'Job', count: 4 },
      ];
    },
  };
}

function visitRequest(body: unknown, origin = 'https://os.swaggconsulting.com') {
  return new Request('https://baileyos-app.vercel.app/api/canon/visit', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify(body),
  });
}

test('visit body accepts only an allowlisted category', () => {
  assert.equal(parseCanonVisitBody({ category: 'canon_reader' }), 'canon_reader');
  assert.equal(parseCanonVisitBody({ category: 'canon_app' }), 'canon_app');
  assert.equal(parseCanonVisitBody({ category: 'canon_download' }), 'canon_download');
  assert.equal(parseCanonVisitBody({ category: 'logged_in' }), null);
  assert.equal(parseCanonVisitBody({ category: 'canon_reader', chapter: 1 }), null);
  assert.equal(parseCanonVisitBody({ category: 'canon_reader', book: 1 }), null);
  assert.equal(parseCanonVisitBody(['canon_reader']), null);
});

test('CORS allows the public Canon origins and rejects others', async () => {
  assert.equal(isCanonVisitOrigin('https://os.swaggconsulting.com'), true);
  assert.equal(isCanonVisitOrigin('https://swaggconsultingllc.github.io'), true);
  assert.equal(isCanonVisitOrigin('https://evil.example'), false);
  const store = memoryStore();
  const allowed = await handleCanonVisit(visitRequest({ category: 'canon_reader' }), { store, allowImpl: () => true });
  assert.equal(allowed.status, 204);
  assert.equal(allowed.headers.get('Access-Control-Allow-Origin'), 'https://os.swaggconsulting.com');
  assert.equal(allowed.headers.get('Access-Control-Allow-Credentials'), 'true');
  const github = await handleCanonVisit(
    visitRequest({ category: 'canon_app' }, 'https://swaggconsultingllc.github.io'),
    { store, allowImpl: () => true },
  );
  assert.equal(github.status, 204);
  assert.equal(github.headers.get('Access-Control-Allow-Origin'), 'https://swaggconsultingllc.github.io');
  const blocked = await handleCanonVisit(
    visitRequest({ category: 'canon_reader' }, 'https://evil.example'),
    { store, allowImpl: () => true },
  );
  assert.equal(blocked.status, 403);
  assert.equal(blocked.headers.get('Access-Control-Allow-Origin'), null);
  assert.deepEqual(store.recorded, ['canon_reader', 'canon_app']);
});

test('the visit endpoint records an allowlisted category and answers 204', async () => {
  const store = memoryStore();
  const ok = await handleCanonVisit(visitRequest({ category: 'canon_download' }), { store, allowImpl: () => true });
  assert.equal(ok.status, 204);
  assert.equal(await ok.text(), '');
  const bad = await handleCanonVisit(visitRequest({ category: 'logged_out_visitor' }), { store, allowImpl: () => true });
  assert.equal(bad.status, 400);
  assert.deepEqual(store.recorded, ['canon_download']);
});

test('the public total returns the all-time canon sum and caches for 5 minutes', async () => {
  const store = memoryStore();
  const res = await handleCanonTotal(
    new Request('https://baileyos-app.vercel.app/api/canon/total', {
      headers: { origin: 'https://os.swaggconsulting.com' },
    }),
    { store },
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Cache-Control'), 'public, max-age=300');
  assert.deepEqual(await res.json(), {
    total: 6,
    since: '2027-01-01',
    earlierByBook: [
      { book: 'Genesis', count: 13 },
      { book: 'Job', count: 4 },
    ],
  });
});

test('the earlier reading log keeps only book name and count', () => {
  assert.deepEqual(
    publicBookTotals([
      { book: 'Genesis', count: 13, chapter: 1, created_at: '2026-12-01' },
      { book: 'Job', count: 4 },
      { book: '', count: 2 },
    ]),
    [{ book: 'Genesis', count: 13 }, { book: 'Job', count: 4 }],
  );
});

test('the steward visit report stays gated to the active steward grant', () => {
  const STEWARD = '11111111-1111-4111-8111-111111111111';
  const MEMBER = '22222222-2222-4222-8222-222222222222';
  assert.deepEqual(stewardReportAccess(null, null), { ok: false, status: 401, error: 'Sign in required.' });
  assert.deepEqual(stewardReportAccess(MEMBER, null), { ok: false, status: 403, error: 'Steward only' });
  assert.deepEqual(stewardReportAccess(STEWARD, { subjectId: STEWARD, revokedAt: null }), { ok: true });
  const route = read('app/api/steward/canon-visits/route.ts');
  const page = read('app/steward/page.tsx');
  const card = read('components/steward/CanonVisitReport.tsx');
  assert.match(route, /stewardReportAccess/);
  assert.match(page, /CanonVisitReport/);
  assert.match(card, /Steward only/);
  assert.match(card, /LAST 28 DAYS BY DAY/);
  assert.match(CANON_VISIT_NOTE, /page opens/);
  assert.match(CANON_VISIT_NOTE, /unique people/);
  assert.match(CANON_VISIT_NOTE, /JavaScript bots/);
  assert.match(CANON_VISIT_NOTE, /Do Not Track/);
  assert.match(CANON_VISIT_NOTE, /Global Privacy Control/);
  assert.equal(/\u2014/.test(CANON_VISIT_NOTE + card + page), false);
});

test('the last 28 days report fills empty days and counts by category', () => {
  const days = last28DaysByDay(
    [
      { category: 'canon_reader', createdAt: '2027-01-01T12:00:00.000Z' },
      { category: 'canon_download', createdAt: '2027-01-01T18:00:00.000Z' },
    ],
    new Date('2027-01-01T20:00:00.000Z'),
  );
  assert.equal(days.length, 28);
  assert.equal(days[0].day, '2026-12-05');
  assert.deepEqual(days[27], {
    day: '2027-01-01',
    canon_reader: 1,
    canon_app: 0,
    canon_download: 1,
    total: 2,
  });
});

test('migrations add canon visit categories, lock canon_reads, and keep the rows', () => {
  const counter = read('supabase/migrations/20270101080000_canon_visit_counter.sql');
  const lock = read('supabase/migrations/20270101080100_canon_reads_steward_lock.sql');
  assert.match(counter, /canon_reader/);
  assert.match(counter, /canon_app/);
  assert.match(counter, /canon_download/);
  assert.match(counter, /record_canon_visit/);
  assert.match(counter, /security definer/i);
  assert.match(counter, /grant execute on function public.record_canon_visit\(text\) to service_role/);
  assert.doesNotMatch(counter, /grant insert on table public.visit_events to anon/);
  assert.match(lock, /revoke all on table public.canon_reads from public, anon, authenticated/);
  assert.match(lock, /canon_reads_steward_select/);
  assert.match(lock, /is_active_steward/);
  assert.match(lock, /canon_reads_book_totals/);
  assert.match(lock, /returns table \(book text, count bigint\)/);
  assert.match(lock, /grant execute on function public.canon_reads_book_totals\(\) to anon, authenticated, service_role/);
  assert.doesNotMatch(lock, /delete from public\.canon_reads/i);
  assert.doesNotMatch(lock, /truncate\s+(table\s+)?public\.canon_reads/i);
  assert.doesNotMatch(lock, /for insert/i);
  assert.doesNotMatch(lock, /for update/i);
  assert.doesNotMatch(lock, /for delete/i);
  assert.match(lock, /Genesis/);
  assert.match(lock, /Qalementos/);
});
