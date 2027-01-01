import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { EXTERNAL_ISSUER_STATUS } from '../age-gate/assurance.ts';
import { AGE_GATE_DESCRIPTION, AGE_GATE_TITLE, DRONE_DESCRIPTION, DRONE_TITLE, NEST_DESCRIPTION, NEST_TITLE } from './copy.ts';

const EM_DASH = /\u2014|&mdash;|&#8212;|&#x2014;/i;

function read(rel: string): string {
  return readFileSync(new URL(rel, import.meta.url), 'utf8');
}

function assertNoEmDash(label: string, text: string) {
  assert.equal(EM_DASH.test(text), false, `${label} still contains an em dash`);
}

test('age-gate and drone user-facing copy has no em dash', () => {
  const files = [
    ['age-gate page', '../../app/age-gate/page.tsx'],
    ['age-gate app', '../../components/age-gate/AgeGateApp.tsx'],
    ['age-gate readout', '../../components/age-gate/AssuranceReadout.tsx'],
    ['drone page', '../../app/drone/page.tsx'],
    ['drone app', '../../components/drone/DroneApp.tsx'],
    ['nest app', '../../components/nest/NestApp.tsx'],
    ['data nest app', '../../components/data-nest/DataNestApp.tsx'],
    ['nest search', '../../lib/queen-ant/nest/search.ts'],
    ['assurance status', '../../lib/age-gate/assurance.ts'],
  ] as const;
  for (const [label, rel] of files) assertNoEmDash(label, read(rel));
  assertNoEmDash('age-gate title', AGE_GATE_TITLE);
  assertNoEmDash('age-gate description', AGE_GATE_DESCRIPTION);
  assertNoEmDash('drone title', DRONE_TITLE);
  assertNoEmDash('drone description', DRONE_DESCRIPTION);
  assertNoEmDash('nest title', NEST_TITLE);
  assertNoEmDash('nest description', NEST_DESCRIPTION);
  assertNoEmDash('issuer status', EXTERNAL_ISSUER_STATUS);
  assert.match(EXTERNAL_ISSUER_STATUS, /not configured: AG-TRUST-001 ratified/);
});

test('ARK dashboard and Canon titles have no em dash', () => {
  const dashboard = read('../../../mission-control/ark-dashboard.html');
  const canon = read('../../../canon/index.html');
  const books = read('../../../canon/books.json');
  assertNoEmDash('ark dashboard', dashboard);
  assertNoEmDash('canon page', canon);
  const parsed = JSON.parse(books) as { books: Array<{ name: string }> };
  assert.equal(parsed.books.length, 81);
  for (const book of parsed.books) assertNoEmDash(`canon book ${book.name}`, book.name);
  assert.match(canon, /<title>81 Canon: Bailey OS<\/title>/);
  assert.match(dashboard, /<title>Bailey ARK: Live Transparency Log<\/title>/);
  assert.match(dashboard, /replace\(\/\\s\*\\u2014\\s\*\/g, ': '\)/);
});
