import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { test } from 'node:test';
import { LivingArchiveRoom } from '../../components/rooms/LivingArchiveRoom.tsx';
import { MissionControlRoom } from '../../components/rooms/MissionControlRoom.tsx';
import { gateKind, gateOutcome, LAUNCH_ROOMS } from '../gate/policy.ts';
import { CORRIDOR_NAMES, corridorReport } from '../landing-stone/corridor.ts';
import {
  ARCHIVE_DOCTRINE,
  ARCHIVE_PANELS,
  ARCHIVE_RETENTION_DAYS,
} from './livingArchive.ts';
import {
  COMMAND_ROOMS,
  PENDING_FORMATION,
  formationFromCorridorPayload,
  liveVerifiedPieces,
  pendingPieces,
} from './missionControl.ts';

const app = new URL('../../', import.meta.url);
const BANNED = /\bproof\b|tamper-proof|\bSAFE\b|90-day|30-day|90 days|30 days/i;
const EM_DASH = '\u2014';

function roomCopy(): string {
  return [
    readFileSync(new URL('app/mission-control/page.tsx', app), 'utf8'),
    readFileSync(new URL('app/living-archive/page.tsx', app), 'utf8'),
    readFileSync(new URL('components/rooms/MissionControlRoom.tsx', app), 'utf8'),
    readFileSync(new URL('components/rooms/LivingArchiveRoom.tsx', app), 'utf8'),
    readFileSync(new URL('lib/rooms/missionControl.ts', app), 'utf8'),
    readFileSync(new URL('lib/rooms/livingArchive.ts', app), 'utf8'),
    readFileSync(new URL('lib/rooms/fishGame.ts', app), 'utf8'),
    readFileSync(new URL('components/rooms/LivingArchiveFishGame.tsx', app), 'utf8'),
  ].join('\n');
}

test('mission control and living archive stay oasis gated and noindex', () => {
  assert.equal(gateKind('/mission-control'), 'oasis');
  assert.equal(gateKind('/living-archive'), 'oasis');
  assert.equal(gateOutcome({ pathname: '/mission-control', hasSession: false, oasisMatches: false }).action, 'redirect');
  assert.equal(gateOutcome({ pathname: '/living-archive', hasSession: false, oasisMatches: false }).action, 'redirect');
  assert.equal(gateOutcome({ pathname: '/mission-control', hasSession: true, oasisMatches: false }).action, 'redirect');
  assert.equal(gateOutcome({ pathname: '/living-archive', hasSession: true, oasisMatches: false }).action, 'redirect');
  assert.equal(gateOutcome({ pathname: '/mission-control', hasSession: true, oasisMatches: true }).action, 'allow');
  assert.equal(gateOutcome({ pathname: '/living-archive', hasSession: true, oasisMatches: true }).action, 'allow');

  const mission = readFileSync(new URL('app/mission-control/page.tsx', app), 'utf8');
  const archive = readFileSync(new URL('app/living-archive/page.tsx', app), 'utf8');
  for (const src of [mission, archive]) {
    assert.match(src, /robots: \{ index: false, follow: false \}/);
    assert.match(src, /force-dynamic/);
  }
});

test('the two rooms render distinct copy, links, and structure', () => {
  const mission = renderToStaticMarkup(createElement(MissionControlRoom));
  const archive = renderToStaticMarkup(createElement(LivingArchiveRoom));

  assert.match(mission, /MISSION CONTROL · COMMAND ROOM/);
  assert.match(mission, /Active corridor path/);
  assert.match(mission, /LIVE verified pieces/);
  assert.match(mission, /PENDING items/);
  assert.match(mission, /href="\/landing-stone\/workspace"/);
  assert.match(mission, /href="\/launch"/);
  assert.match(mission, /href="\/suite"/);
  assert.match(mission, /href="\/data-nest"/);
  assert.match(mission, /href="\/living-archive"/);
  assert.match(mission, /href="\/canon"/);
  for (const name of CORRIDOR_NAMES) assert.match(mission, new RegExp(name));

  assert.match(archive, /LIVING ARCHIVE · FISH GAME/);
  assert.match(archive, /28-day lunar retention cycle/);
  assert.match(archive, /Closed cycles/);
  assert.match(archive, /Archived record overview/);
  assert.match(archive, /href="\/canon"/);
  assert.equal(archive.includes('living-archive.html'), false);
  assert.match(archive, /Badges are recognition. No cash, no prizes/);
  assert.match(archive, /Signal Fish game/);
  assert.match(archive, /AI prepares, Steward ABSCS81 decides/);
  assert.match(archive, /PENDING/);
  assert.equal(archive.includes('Active corridor path'), false);
  assert.equal(mission.includes('28-day lunar retention cycle'), false);
  assert.equal(mission.includes('You passed the LinkedIn sign-in and the 18+ step.'), false);
  assert.equal(archive.includes('You passed the LinkedIn sign-in and the 18+ step.'), false);
  assert.notEqual(mission, archive);
});

test('static formation stays PENDING and LIVE appears only from a valid corridor payload', () => {
  assert.deepEqual(PENDING_FORMATION.map((step) => step.name), [...CORRIDOR_NAMES]);
  assert.equal(liveVerifiedPieces(PENDING_FORMATION).length, 0);
  assert.ok(pendingPieces(PENDING_FORMATION).length >= 5);
  assert.equal(PENDING_FORMATION.every((step) => step.mark !== 'LIVE' && !step.mark.includes('LIVE')), true);

  const live = formationFromCorridorPayload(corridorReport({ configured: true, records: [] }));
  assert.ok(live);
  assert.equal(live?.[2].mark, 'LIVE · PENDING');
  assert.equal(liveVerifiedPieces(live || []).some((step) => step.name === 'Landing Stone'), true);
  assert.equal(live?.[2].href, '/landing-stone/workspace');

  assert.equal(formationFromCorridorPayload({ steps: [] }), null);
  assert.equal(formationFromCorridorPayload({ steps: [{ name: 'Invented', mark: 'LIVE' }] }), null);
  assert.equal(formationFromCorridorPayload(null), null);
});

test('living archive keeps 28-day retention and invents no records', () => {
  assert.equal(ARCHIVE_RETENTION_DAYS, 28);
  assert.equal(ARCHIVE_DOCTRINE, 'AI prepares, Steward ABSCS81 decides.');
  assert.equal(ARCHIVE_PANELS.some((panel) => panel.status === 'PENDING'), true);
  const archive = renderToStaticMarkup(createElement(LivingArchiveRoom));
  assert.equal(/\d{4}-\d{2}-\d{2}/.test(archive), false);
  assert.equal(/vote recorded|votes?:/i.test(archive), false);
  assert.match(archive, /No closed cycle is wired/);
  assert.match(archive, /No record, vote, or timestamp is shown/);
});

test('room copy follows steward wording and launch details distinguish the rooms', () => {
  const copy = roomCopy();
  const rendered = [
    renderToStaticMarkup(createElement(MissionControlRoom)),
    renderToStaticMarkup(createElement(LivingArchiveRoom)),
  ].join('\n');
  assert.equal(BANNED.test(copy), false);
  assert.equal(BANNED.test(rendered), false);
  assert.equal(copy.includes(EM_DASH), false);
  assert.equal(rendered.includes(EM_DASH), false);
  assert.match(copy, /Grand Junction, CO/);
  assert.equal(rendered.includes('@'), false);
  assert.equal(/\b\d{5}\b/.test(rendered), false);
  assert.equal(COMMAND_ROOMS.some((room) => room.href === '/living-archive'), true);
  assert.match(LAUNCH_ROOMS.find((room) => room.href === '/mission-control')?.detail || '', /Command room/);
  assert.match(LAUNCH_ROOMS.find((room) => room.href === '/living-archive')?.detail || '', /Fish game/);
});
