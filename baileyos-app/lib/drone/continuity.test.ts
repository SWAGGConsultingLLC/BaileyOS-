import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  continuityRules,
  detectOperatingMode,
  readConnectionHint,
  resolveDisplayedMode,
} from './continuity.ts';

test('offline is Dark, a constrained link is Degraded, and a usable link is Online', () => {
  assert.equal(detectOperatingMode({ online: false }), 'dark');
  assert.equal(detectOperatingMode({ online: true, effectiveType: '2g' }), 'degraded');
  assert.equal(detectOperatingMode({ online: true, effectiveType: 'slow-2g' }), 'degraded');
  assert.equal(detectOperatingMode({ online: true, rtt: 800 }), 'degraded');
  assert.equal(detectOperatingMode({ online: true, downlink: 0.3 }), 'degraded');
  assert.equal(detectOperatingMode({ online: true, saveData: true }), 'degraded');
  assert.equal(detectOperatingMode({ online: true, effectiveType: '4g', rtt: 50, downlink: 10 }), 'online');
});

test('preview can inspect a mode without changing the live detection result', () => {
  assert.equal(resolveDisplayedMode('online', 'live'), 'online');
  assert.equal(resolveDisplayedMode('online', 'dark'), 'dark');
  assert.equal(resolveDisplayedMode('dark', 'degraded'), 'degraded');
  assert.equal(resolveDisplayedMode('degraded', 'live'), 'degraded');
});

test('every mode keeps live detection on and marks flight telemetry and cloud sync as not configured', () => {
  for (const mode of ['online', 'degraded', 'dark'] as const) {
    const rules = continuityRules(mode);
    assert.equal(rules.liveDetection, 'live');
    assert.equal(rules.flightTelemetry, 'not configured');
    assert.equal(rules.rcLink, 'not configured');
    assert.equal(rules.liveVideo, 'not configured');
    assert.equal(rules.cloudSync, 'not configured');
    assert.equal(rules.syncQueue, 'not configured');
    assert.equal(rules.humanAuthorizationRequired, true);
    assert.equal(rules.localCacheRetentionDays, 28);
    assert.match(rules.summary, /not configured/);
  }
  assert.equal(continuityRules('dark').darkRequiresExplicitConfirm, true);
  assert.equal(continuityRules('online').statusLabel, 'ONLINE');
  assert.equal(continuityRules('degraded').statusLabel, 'DEGRADED');
  assert.equal(continuityRules('dark').statusLabel, 'DARK');
});

test('connection hints come from the browser object and do not invent drone metrics', () => {
  assert.deepEqual(readConnectionHint({ onLine: false }), {
    online: false,
    effectiveType: null,
    downlink: null,
    rtt: null,
    saveData: false,
  });
  assert.equal(readConnectionHint({ onLine: true, connection: { effectiveType: '3g', rtt: 120, downlink: 1.5 } }).effectiveType, '3g');
});

test('the Drone page owns continuity, and Age Gate links to it', () => {
  const drone = readFileSync(new URL('../../components/drone/DroneApp.tsx', import.meta.url), 'utf8');
  const readout = readFileSync(new URL('../../components/age-gate/AssuranceReadout.tsx', import.meta.url), 'utf8');
  const age = readFileSync(new URL('../../components/age-gate/AgeGateApp.tsx', import.meta.url), 'utf8');
  const landing = readFileSync(new URL('../../public/landing-stone/index.html', import.meta.url), 'utf8');
  const repoLanding = readFileSync(new URL('../../../landing-stone/index.html', import.meta.url), 'utf8');
  const cockpit = readFileSync(new URL('../../app/landing-stone/cockpit/page.tsx', import.meta.url), 'utf8');
  assert.match(drone, /Mode preview/);
  assert.match(drone, /aria-pressed/);
  assert.match(drone, /lg:grid-cols-3/);
  assert.match(drone, /Live detection/);
  assert.match(drone, /not configured/);
  assert.match(drone, /href="\/age-gate"/);
  assert.match(drone, /AI prepares/);
  assert.match(drone, /Human authorizes/);
  assert.match(drone, /Steward ABSCS81/);
  assert.match(drone, /Grand Junction, CO/);
  assert.match(drone, /NO ACTIVE VETO/);
  assert.match(drone, /tamper-evident decision record/);
  assert.match(drone, /AssuranceReadout/);
  assert.match(readout, /Verification validity/);
  assert.match(readout, /Credential trust/);
  assert.match(readout, /Operational assurance/);
  assert.match(age, /AssuranceReadout/);
  assert.match(drone, /72 h freshness bound/);
  assert.match(drone, /Revocation status in Dark mode/);
  assert.match(drone, /spec \/ planned/);
  assert.match(drone, /Steward unreachable/);
  assert.equal(drone.includes('90-day'), false);
  assert.equal(drone.toLowerCase().includes('proof'), false);
  assert.equal(drone.includes('tamper-proof'), false);
  assert.equal(/\bSAFE\b/.test(drone), false);
  assert.equal(/\bGO\b/.test(drone), false);
  assert.equal(drone.includes('fetch('), false);
  assert.match(age, /href="\/drone"/);
  assert.match(age, /28 days/);
  assert.match(age, /never sent/);
  assert.match(age, /self-attestation fallback/i);
  assert.match(age, /Witness Log/);
  assert.match(age, /Clear/);
  assert.equal(/\bGO\b/.test(age), false);
  assert.equal(age.includes('Mode preview'), false);
  assert.equal(age.toLowerCase().includes('proof'), false);
  assert.equal(/\bSAFE\b/.test(age), false);
  assert.match(landing, /href="\/age-gate"/);
  assert.match(landing, /href="\/drone"/);
  assert.match(repoLanding, /href="\/age-gate"/);
  assert.match(repoLanding, /href="\/drone"/);
  assert.match(cockpit, /href="\/age-gate"/);
  assert.match(cockpit, /href="\/drone"/);
});
