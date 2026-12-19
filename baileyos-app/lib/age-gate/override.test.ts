import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateGate, stewardOverride } from './assurance.ts';
import {
  gateHoldReadout,
  hardVetoReasons,
  isHardVeto,
  isRecoverableException,
  overrideButtonLabel,
  witnessEntryVerified,
} from './override.ts';
import { buildWitnessEntry } from './witness.ts';

test('Axis 1 Fail and the other hard vetoes are never overridable', () => {
  const failed = evaluateGate({ source: 'none', mode: 'online', stewardReachable: true });
  assert.equal(failed.verificationValidity, 'Fail');
  assert.equal(isHardVeto(failed), true);
  assert.deepEqual(hardVetoReasons(failed), ['axis1-fail']);
  assert.equal(stewardOverride({ readout: failed, loggedAuthority: true }).allowed, false);
  assert.equal(stewardOverride({ readout: failed, loggedAuthority: true }).opensGate, false);

  const recoverable = evaluateGate({
    source: 'self-attestation',
    thresholdOutcome: 'above',
    mode: 'online',
    stewardReachable: true,
  });
  assert.equal(recoverable.verificationValidity, 'Pass');
  assert.equal(isHardVeto(recoverable), false);
  assert.equal(isRecoverableException(recoverable), true);
  assert.equal(stewardOverride({ readout: recoverable, loggedAuthority: true }).allowed, true);
  assert.equal(stewardOverride({ readout: recoverable, loggedAuthority: true }).opensGate, true);

  assert.equal(isHardVeto(recoverable, { replayHit: true }), true);
  assert.equal(isHardVeto(recoverable, { evaluationTimeUtc: 'yesterday' }), true);
  assert.equal(isHardVeto(recoverable, { bundleAgeHours: 700 }), true);
  assert.equal(stewardOverride({ readout: recoverable, loggedAuthority: true, context: { replayHit: true } }).opensGate, false);
});

test('the override button and gate-hold readout match opensGate', () => {
  assert.equal(overrideButtonLabel({ stewardReachable: true, hardVeto: true, recoverable: false }), 'Hard veto · override refused');
  assert.equal(overrideButtonLabel({ stewardReachable: true, hardVeto: false, recoverable: true }), 'Record recoverable override');
  assert.equal(gateHoldReadout({ gateHolds: true, overrideLogged: false, hardVeto: true }), 'HARD VETO · GATE HOLDS');
  assert.equal(gateHoldReadout({ gateHolds: false, overrideLogged: true, hardVeto: false }), 'OVERRIDE LOGGED · RECOVERABLE EXCEPTION · GATE OPEN');
  const entry = buildWitnessEntry({
    id: 'w-1',
    recordedAt: Date.now(),
    action: 'self-attestation-acceptance',
    verificationValidity: 'Pass',
    credentialTrust: 'Untrusted',
    operationalAssurance: 'Requires steward review',
    failClosed: true,
    mode: 'online',
  });
  assert.equal(witnessEntryVerified(entry), true);
  assert.equal(witnessEntryVerified({ ...entry, authority: 'steward-logged', action: 'hold' }), false);
});
