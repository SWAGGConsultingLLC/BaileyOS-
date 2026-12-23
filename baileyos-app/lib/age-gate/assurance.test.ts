import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  CREDENTIAL_TRUST,
  EXTERNAL_ISSUER_STATUS,
  OPERATIONAL_ASSURANCE,
  VERIFICATION_VALIDITY,
  darkModeRevocationStatus,
  evaluateAuthoritative,
  evaluateGate,
  evaluateSelfAttestation,
  isFailClosed,
  stewardOverride,
} from './assurance.ts';

test('the three axes use only the ratified vocabulary', () => {
  assert.deepEqual([...VERIFICATION_VALIDITY], ['Pass', 'Fail']);
  assert.deepEqual([...CREDENTIAL_TRUST], ['Trusted', 'Untrusted', 'Unknown']);
  assert.deepEqual([...OPERATIONAL_ASSURANCE], ['Sufficient', 'Insufficient', 'Requires steward review']);
});

test('self-attestation maps exclusively to Untrusted and Requires steward review', () => {
  for (const outcome of ['above', 'below', 'boundary', 'invalid'] as const) {
    const axes = evaluateSelfAttestation(outcome);
    assert.equal(axes.credentialTrust, 'Untrusted');
    assert.equal(axes.operationalAssurance, 'Requires steward review');
    assert.equal(isFailClosed(axes), true);
  }
  assert.equal(evaluateSelfAttestation('above').verificationValidity, 'Pass');
  assert.equal(evaluateSelfAttestation('below').verificationValidity, 'Fail');
  assert.equal(evaluateSelfAttestation('boundary').verificationValidity, 'Fail');
});

test('self-attestation never auto-clears an authoritative gate', () => {
  const readout = evaluateGate({
    source: 'self-attestation',
    thresholdOutcome: 'above',
    mode: 'online',
    stewardReachable: true,
  });
  assert.equal(readout.verificationValidity, 'Pass');
  assert.equal(readout.credentialTrust, 'Untrusted');
  assert.equal(readout.operationalAssurance, 'Requires steward review');
  assert.equal(readout.failClosed, true);
  assert.equal(readout.autoClear, false);
  assert.equal(readout.gateHolds, true);
  assert.equal(readout.stewardOverrideRequired, true);
});

test('Fail on Axis 1 or Untrusted on Axis 2 forces fail-closed regardless of Axis 3', () => {
  assert.equal(isFailClosed({
    verificationValidity: 'Fail',
    credentialTrust: 'Trusted',
    operationalAssurance: 'Sufficient',
  }), true);
  assert.equal(isFailClosed({
    verificationValidity: 'Pass',
    credentialTrust: 'Untrusted',
    operationalAssurance: 'Sufficient',
  }), true);
  assert.equal(isFailClosed({
    verificationValidity: 'Pass',
    credentialTrust: 'Untrusted',
    operationalAssurance: 'Requires steward review',
  }), true);
  assert.equal(isFailClosed({
    verificationValidity: 'Pass',
    credentialTrust: 'Trusted',
    operationalAssurance: 'Sufficient',
  }), false);
  assert.equal(isFailClosed({
    verificationValidity: 'Pass',
    credentialTrust: 'Unknown',
    operationalAssurance: 'Insufficient',
  }), false);
});

test('an unconfigured issuer stays Fail and Unknown, and a simulated trusted credential can read Sufficient', () => {
  const missing = evaluateAuthoritative(null);
  assert.deepEqual(missing, {
    verificationValidity: 'Fail',
    credentialTrust: 'Unknown',
    operationalAssurance: 'Insufficient',
  });
  const trusted = evaluateAuthoritative({
    issuerConfigured: true,
    issuerTrusted: true,
    signatureValid: true,
    credentialFresh: true,
    revoked: false,
  });
  assert.deepEqual(trusted, {
    verificationValidity: 'Pass',
    credentialTrust: 'Trusted',
    operationalAssurance: 'Sufficient',
  });
  const stale = evaluateAuthoritative({
    issuerConfigured: true,
    issuerTrusted: true,
    signatureValid: true,
    credentialFresh: false,
    revoked: false,
  });
  assert.equal(stale.verificationValidity, 'Fail');
  assert.equal(isFailClosed(stale), true);
});

test('QUORUM INCOMPLETE is informational and does not change the readout axes', () => {
  const readout = evaluateGate({
    source: 'none',
    mode: 'online',
    stewardReachable: true,
  });
  assert.equal(readout.quorumLabel, 'QUORUM INCOMPLETE');
  assert.equal(readout.verificationValidity, 'Fail');
  assert.equal(readout.credentialTrust, 'Unknown');
  assert.equal(readout.operationalAssurance, 'Insufficient');
  assert.match(readout.summary, /gate holds/i);
});

test('Dark mode revocation is Unknown, and an unreachable steward holds the gate', () => {
  assert.equal(darkModeRevocationStatus(), 'Unknown');
  const dark = evaluateGate({
    source: 'none',
    mode: 'dark',
    stewardReachable: true,
    priorCredentialPresent: false,
    pinnedMaterialConnected: false,
  });
  assert.equal(dark.revocationStatus, 'Unknown');
  assert.equal(dark.verificationValidity, 'Fail');
  assert.notEqual(dark.revocationStatus, 'Valid');
  const unreachable = evaluateGate({
    source: 'none',
    mode: 'online',
    stewardReachable: false,
  });
  assert.equal(unreachable.failClosed, true);
  assert.equal(unreachable.gateHolds, true);
  assert.match(unreachable.summary, /Nothing auto-opens/);
});

test('a steward override requires logged authority and is never silent', () => {
  const readout = evaluateGate({
    source: 'self-attestation',
    thresholdOutcome: 'above',
    mode: 'online',
    stewardReachable: true,
  });
  assert.deepEqual(stewardOverride({ readout, loggedAuthority: false }), {
    allowed: false,
    witnessRequired: true,
    opensGate: false,
    silent: false,
    hardVeto: false,
  });
  assert.equal(stewardOverride({ readout, loggedAuthority: true }).allowed, true);
  assert.equal(stewardOverride({ readout, loggedAuthority: true }).opensGate, true);
  assert.equal(stewardOverride({ readout, loggedAuthority: true }).silent, false);
  const hard = evaluateGate({ source: 'none', mode: 'online', stewardReachable: true });
  assert.equal(stewardOverride({ readout: hard, loggedAuthority: true }).allowed, false);
  assert.equal(stewardOverride({ readout: hard, loggedAuthority: true }).opensGate, false);
  assert.equal(stewardOverride({ readout: hard, loggedAuthority: true }).hardVeto, true);
});

test('Age Gate and Drone render the exact axis vocabulary and omit forbidden wording', () => {
  const files = [
    'components/age-gate/AgeGateApp.tsx',
    'components/age-gate/AssuranceReadout.tsx',
    'components/drone/DroneApp.tsx',
    'lib/age-gate/assurance.ts',
    'lib/age-gate/override.ts',
  ];
  const src = files.map((file) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')).join('\n');
  assert.match(src, /Verification validity/);
  assert.match(src, /Credential trust/);
  assert.match(src, /Operational assurance/);
  assert.match(src, /Requires steward review/);
  assert.match(src, /not configured — AG-TRUST-001 ratified, awaiting external issuer key/);
  assert.match(src, /self-attestation fallback/i);
  assert.match(src, /Age Gate OS retains no identifying attributes or birth dates/);
  assert.equal(src.toLowerCase().includes('proof'), false);
  assert.equal(src.includes('tamper-proof'), false);
  assert.equal(/\bSAFE\b/.test(src), false);
  assert.equal(/\bGO\b/.test(src), false);
  assert.equal(/confidence meter/i.test(src), false);
  assert.equal(src.includes('WASM'), true);
  assert.equal(/zkp circuit/i.test(src), true);
  assert.equal(EXTERNAL_ISSUER_STATUS, 'not configured — AG-TRUST-001 ratified, awaiting external issuer key');
});
