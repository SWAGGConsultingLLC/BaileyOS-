import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  categoryForEvent,
  handleGateEvent,
  isGateEventOrigin,
  parseGateEventBody,
  type GateEventStore,
} from './event.ts';

const ROOT = new URL('../../', import.meta.url);

function memoryStore(): GateEventStore & { recorded: string[] } {
  const recorded: string[] = [];
  return {
    recorded,
    async record(category) { recorded.push(category); },
  };
}

function eventRequest(body: unknown, origin = 'https://www.swaggconsulting.com') {
  return new Request('https://baileyos-app.vercel.app/api/gate/event', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify(body),
  });
}

test('gate event body accepts only the allowlisted gate and event', () => {
  assert.deepEqual(parseGateEventBody({ gate: 'oasis', event: 'shown' }), { gate: 'oasis', event: 'shown' });
  assert.deepEqual(parseGateEventBody({ gate: 'vercel_oasis', event: 'yes' }), { gate: 'vercel_oasis', event: 'yes' });
  assert.deepEqual(parseGateEventBody({ gate: 'age_gate', event: 'backed_out' }), { gate: 'age_gate', event: 'backed_out' });
  assert.equal(parseGateEventBody({ gate: 'oasis', event: 'shown', ip: '1.1.1.1' }), null);
  assert.equal(parseGateEventBody({ gate: 'other', event: 'shown' }), null);
  assert.equal(parseGateEventBody({ category: 'gate_shown' }), null);
  assert.equal(categoryForEvent('shown'), 'gate_shown');
  assert.equal(categoryForEvent('yes'), 'gate_yes');
  assert.equal(categoryForEvent('no'), 'gate_no');
  assert.equal(categoryForEvent('backed_out'), 'backed_out');
});

test('CORS allows the Hostinger Oasis origins and rejects others', async () => {
  assert.equal(isGateEventOrigin('https://www.swaggconsulting.com'), true);
  assert.equal(isGateEventOrigin('https://swaggconsulting.com'), true);
  assert.equal(isGateEventOrigin('https://evil.example'), false);
  const store = memoryStore();
  const allowed = await handleGateEvent(eventRequest({ gate: 'oasis', event: 'shown' }), { store, allowImpl: () => true });
  assert.equal(allowed.status, 204);
  assert.equal(allowed.headers.get('Access-Control-Allow-Origin'), 'https://www.swaggconsulting.com');
  const apex = await handleGateEvent(
    eventRequest({ gate: 'oasis', event: 'yes' }, 'https://swaggconsulting.com'),
    { store, allowImpl: () => true },
  );
  assert.equal(apex.status, 204);
  const blocked = await handleGateEvent(
    eventRequest({ gate: 'oasis', event: 'no' }, 'https://evil.example'),
    { store, allowImpl: () => true },
  );
  assert.equal(blocked.status, 403);
  assert.equal(blocked.headers.get('Access-Control-Allow-Origin'), null);
  assert.deepEqual(store.recorded, ['gate_shown', 'gate_yes']);
});

test('the event endpoint records an allowlisted category and answers 204', async () => {
  const store = memoryStore();
  const ok = await handleGateEvent(eventRequest({ gate: 'age_gate', event: 'backed_out' }), { store, allowImpl: () => true });
  assert.equal(ok.status, 204);
  assert.equal(await ok.text(), '');
  const bad = await handleGateEvent(eventRequest({ gate: 'oasis', event: 'cookie' }), { store, allowImpl: () => true });
  assert.equal(bad.status, 400);
  assert.deepEqual(store.recorded, ['backed_out']);
});

test('the migration and Hostinger snippet keep the privacy rules', () => {
  const sql = readFileSync(new URL('supabase/migrations/20270101090000_gate_events_and_fish_progress.sql', ROOT), 'utf8');
  const snippet = readFileSync(new URL('../docs/hostinger/oasis-gate-v6.js', ROOT), 'utf8');
  const oasis = readFileSync(new URL('components/gate/OasisGate.tsx', ROOT), 'utf8');
  assert.match(sql, /gate_shown/);
  assert.match(sql, /gate_yes/);
  assert.match(sql, /gate_no/);
  assert.match(sql, /backed_out/);
  for (const category of ['logged_out_visitor', 'logged_in', 'blocked', 'canon_reader', 'canon_app', 'canon_download']) {
    assert.match(sql, new RegExp(category));
  }
  assert.match(sql, /record_gate_event/);
  assert.match(sql, /security definer/i);
  assert.match(sql, /living_archive_progress/);
  assert.match(sql, /subject_id = auth.uid\(\)/);
  assert.match(sql, /Not applied live/);
  assert.doesNotMatch(sql, /aklxxrmytplbrjqunkpg/);
  assert.match(snippet, /https:\/\/baileyos-app.vercel.app\/api\/gate\/event/);
  assert.match(snippet, /sendBeacon/);
  assert.match(snippet, /https:\/\/baileyos-app.vercel.app\/living-archive/);
  assert.equal(snippet.includes('age_assertions'), false);
  assert.equal(snippet.includes('aklxxrmytplbrjqunkpg'), false);
  assert.equal(snippet.includes('token_hash'), false);
  assert.match(oasis, /No, back out/);
  assert.equal(/\u2014/.test(sql + snippet + oasis), false);
});
