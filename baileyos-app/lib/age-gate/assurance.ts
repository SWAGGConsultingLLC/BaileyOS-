/**
 * AG-ISSUER-001 three-axis assurance model.
 * Axis values use the ratified vocabulary only.
 * Self-attestation never auto-clears an authoritative gate.
 */

import type { OperatingMode } from '../drone/continuity';
import type { ThresholdOutcome } from './threshold';
import { hardVetoReasons, isRecoverableException } from './override';

export const VERIFICATION_VALIDITY = ['Pass', 'Fail'] as const;
export const CREDENTIAL_TRUST = ['Trusted', 'Untrusted', 'Unknown'] as const;
export const OPERATIONAL_ASSURANCE = ['Sufficient', 'Insufficient', 'Requires steward review'] as const;

export type VerificationValidity = (typeof VERIFICATION_VALIDITY)[number];
export type CredentialTrust = (typeof CREDENTIAL_TRUST)[number];
export type OperationalAssurance = (typeof OPERATIONAL_ASSURANCE)[number];

export type AssuranceAxes = {
  verificationValidity: VerificationValidity;
  credentialTrust: CredentialTrust;
  operationalAssurance: OperationalAssurance;
};

export type EvidenceSource = 'none' | 'self-attestation' | 'authoritative';

export type RevocationStatus = 'Unknown' | 'Revoked' | 'Not revoked';

export const EXTERNAL_ISSUER_STATUS = 'not configured — AG-TRUST-001 ratified, awaiting external issuer key';
export const QUORUM_INCOMPLETE = 'QUORUM INCOMPLETE';
export const ZERO_PII_BOUNDARY =
  'Age Gate OS retains no identifying attributes or birth dates. An external issuer may process personal information during issuance outside this system\'s boundary.';

export type AssuranceReadout = AssuranceAxes & {
  failClosed: boolean;
  autoClear: false;
  stewardOverrideRequired: boolean;
  quorumLabel: typeof QUORUM_INCOMPLETE | null;
  source: EvidenceSource;
  issuerStatus: typeof EXTERNAL_ISSUER_STATUS;
  revocationStatus: RevocationStatus;
  stewardReachable: boolean;
  gateHolds: boolean;
  summary: string;
};

export type AuthoritativeEvidence = {
  issuerConfigured: boolean;
  issuerTrusted: boolean;
  signatureValid: boolean;
  credentialFresh: boolean;
  revoked: boolean | null;
};

export type GateContext = {
  source: EvidenceSource;
  thresholdOutcome?: ThresholdOutcome | null;
  authoritative?: AuthoritativeEvidence | null;
  mode: OperatingMode;
  stewardReachable: boolean;
  priorCredentialPresent?: boolean;
  pinnedMaterialConnected?: boolean;
};

/** Fail on Axis 1 or Untrusted on Axis 2 forces fail-closed, regardless of Axis 3. */
export function isFailClosed(axes: AssuranceAxes): boolean {
  return axes.verificationValidity === 'Fail' || axes.credentialTrust === 'Untrusted';
}

export function isVerificationValidity(value: unknown): value is VerificationValidity {
  return value === 'Pass' || value === 'Fail';
}

export function isCredentialTrust(value: unknown): value is CredentialTrust {
  return value === 'Trusted' || value === 'Untrusted' || value === 'Unknown';
}

export function isOperationalAssurance(value: unknown): value is OperationalAssurance {
  return value === 'Sufficient' || value === 'Insufficient' || value === 'Requires steward review';
}

function readout(
  axes: AssuranceAxes,
  extras: {
    source: EvidenceSource;
    revocationStatus: RevocationStatus;
    stewardReachable: boolean;
    quorumLabel: typeof QUORUM_INCOMPLETE | null;
    summary: string;
  },
): AssuranceReadout {
  const failClosed = isFailClosed(axes) || extras.stewardReachable === false;
  return {
    ...axes,
    failClosed,
    autoClear: false,
    stewardOverrideRequired: failClosed,
    quorumLabel: extras.quorumLabel,
    source: extras.source,
    issuerStatus: EXTERNAL_ISSUER_STATUS,
    revocationStatus: extras.revocationStatus,
    stewardReachable: extras.stewardReachable,
    gateHolds: true,
    summary: extras.summary,
  };
}

function selfAttestationValidity(outcome: ThresholdOutcome | null | undefined): VerificationValidity {
  return outcome === 'above' ? 'Pass' : 'Fail';
}

/**
 * Self-attestation maps exclusively to Credential trust: Untrusted
 * and Operational assurance: Requires steward review.
 */
export function evaluateSelfAttestation(outcome: ThresholdOutcome | null | undefined): AssuranceAxes {
  return {
    verificationValidity: selfAttestationValidity(outcome),
    credentialTrust: 'Untrusted',
    operationalAssurance: 'Requires steward review',
  };
}

export function evaluateAuthoritative(evidence: AuthoritativeEvidence | null | undefined): AssuranceAxes {
  if (!evidence || evidence.issuerConfigured !== true) {
    return {
      verificationValidity: 'Fail',
      credentialTrust: 'Unknown',
      operationalAssurance: 'Insufficient',
    };
  }
  if (evidence.signatureValid !== true || evidence.revoked === true || evidence.credentialFresh !== true) {
    return {
      verificationValidity: 'Fail',
      credentialTrust: evidence.issuerTrusted ? 'Trusted' : evidence.issuerTrusted === false ? 'Untrusted' : 'Unknown',
      operationalAssurance: 'Insufficient',
    };
  }
  if (evidence.issuerTrusted !== true) {
    return {
      verificationValidity: 'Pass',
      credentialTrust: evidence.issuerTrusted === false ? 'Untrusted' : 'Unknown',
      operationalAssurance: evidence.issuerTrusted === false ? 'Requires steward review' : 'Insufficient',
    };
  }
  return {
    verificationValidity: 'Pass',
    credentialTrust: 'Trusted',
    operationalAssurance: 'Sufficient',
  };
}

export function darkModeRevocationStatus(): 'Unknown' {
  return 'Unknown';
}

function darkModeAxes(context: GateContext): AssuranceAxes {
  const prior = context.priorCredentialPresent === true;
  const fresh = context.authoritative?.credentialFresh === true;
  const pinned = context.pinnedMaterialConnected === true;
  if (!prior || !fresh || !pinned) {
    return {
      verificationValidity: 'Fail',
      credentialTrust: context.source === 'self-attestation' ? 'Untrusted' : 'Unknown',
      operationalAssurance: context.source === 'self-attestation' ? 'Requires steward review' : 'Insufficient',
    };
  }
  return evaluateAuthoritative(context.authoritative);
}

export function evaluateGate(context: GateContext): AssuranceReadout {
  const quorumLabel = QUORUM_INCOMPLETE;
  const stewardReachable = context.stewardReachable;
  const revocationStatus: RevocationStatus = context.mode === 'dark'
    ? darkModeRevocationStatus()
    : context.authoritative?.revoked === true
      ? 'Revoked'
      : context.authoritative?.revoked === false && context.authoritative.issuerConfigured
        ? 'Not revoked'
        : 'Unknown';

  if (!stewardReachable) {
    const axes: AssuranceAxes = context.mode === 'dark'
      ? darkModeAxes(context)
      : context.source === 'self-attestation'
        ? evaluateSelfAttestation(context.thresholdOutcome)
        : {
            verificationValidity: 'Fail',
            credentialTrust: 'Unknown',
            operationalAssurance: 'Insufficient',
          };
    return readout(axes, {
      source: context.source,
      revocationStatus,
      stewardReachable: false,
      quorumLabel,
      summary: 'Steward unreachable. Fail-closed. The gate holds. Nothing auto-opens.',
    });
  }

  if (context.mode === 'dark') {
    const axes = darkModeAxes(context);
    return readout(axes, {
      source: context.source,
      revocationStatus,
      stewardReachable: true,
      quorumLabel,
      summary: 'Dark mode verifies only previously obtained, still-fresh credentials against pinned verification material. Pinned verification material is spec / planned. Revocation status is Unknown. The gate holds.',
    });
  }

  if (context.source === 'self-attestation') {
    const axes = evaluateSelfAttestation(context.thresholdOutcome);
    return readout(axes, {
      source: 'self-attestation',
      revocationStatus,
      stewardReachable: true,
      quorumLabel,
      summary: 'Self-attestation fallback. Credential trust is Untrusted. Operational assurance is Requires steward review. Self-attestation never auto-clears an authoritative gate.',
    });
  }

  if (context.source === 'authoritative') {
    const axes = evaluateAuthoritative(context.authoritative);
    return readout(axes, {
      source: 'authoritative',
      revocationStatus,
      stewardReachable: true,
      quorumLabel,
      summary: `Authoritative path. External issuer integration is ${EXTERNAL_ISSUER_STATUS}.`,
    });
  }

  return readout(
    {
      verificationValidity: 'Fail',
      credentialTrust: 'Unknown',
      operationalAssurance: 'Insufficient',
    },
    {
      source: 'none',
      revocationStatus,
      stewardReachable: true,
      quorumLabel,
      summary: `No authoritative credential is present. External issuer integration is ${EXTERNAL_ISSUER_STATUS}. The gate holds.`,
    },
  );
}

export function stewardOverride(input: {
  readout: AssuranceReadout;
  loggedAuthority: boolean;
  context?: {
    replayHit?: boolean;
    evaluationTimeUtc?: string | null;
    bundleAgeHours?: number | null;
    bundleSkewHours?: number | null;
  };
}): { allowed: boolean; witnessRequired: true; opensGate: boolean; silent: false; hardVeto: boolean } {
  const reasons = hardVetoReasons(input.readout, input.context);
  const hardVeto = reasons.length > 0;
  if (!input.loggedAuthority || input.readout.stewardReachable === false || hardVeto) {
    return { allowed: false, witnessRequired: true, opensGate: false, silent: false, hardVeto };
  }
  const recoverable = isRecoverableException(input.readout, input.context);
  return { allowed: recoverable, witnessRequired: true, opensGate: recoverable, silent: false, hardVeto: false };
}

export function formatAxisLines(axes: AssuranceAxes): string[] {
  return [
    `Verification validity: ${axes.verificationValidity}`,
    `Credential trust: ${axes.credentialTrust}`,
    `Operational assurance: ${axes.operationalAssurance}`,
  ];
}
