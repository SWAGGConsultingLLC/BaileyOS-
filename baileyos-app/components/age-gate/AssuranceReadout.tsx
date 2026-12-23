import React from 'react';
import {
  QUORUM_INCOMPLETE,
  formatAxisLines,
  type AssuranceReadout as Readout,
} from '@/lib/age-gate/assurance';

export function AssuranceReadout({ readout, gateHolds }: { readout: Readout; gateHolds?: boolean }) {
  const holds = gateHolds ?? readout.gateHolds;
  const lines = formatAxisLines(readout);
  return (
    <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Three-axis assurance">
      <p className="font-mono text-xs tracking-[0.16em] text-[#C9943A]">THREE-AXIS ASSURANCE</p>
      <h2 className="mt-2 text-xl text-white">Assurance readout</h2>
      <dl className="mt-3 grid gap-2">
        <div className="rounded border border-[#C9943A]/30 p-3">
          <dt className="font-mono text-sm tracking-[0.12em] text-[#C9943A]">Verification validity</dt>
          <dd className="mt-1 text-2xl text-white">{readout.verificationValidity}</dd>
        </div>
        <div className="rounded border border-[#C9943A]/30 p-3">
          <dt className="font-mono text-sm tracking-[0.12em] text-[#C9943A]">Credential trust</dt>
          <dd className="mt-1 text-2xl text-white">{readout.credentialTrust}</dd>
        </div>
        <div className="rounded border border-[#C9943A]/30 p-3">
          <dt className="font-mono text-sm tracking-[0.12em] text-[#C9943A]">Operational assurance</dt>
          <dd className="mt-1 text-2xl text-white">{readout.operationalAssurance}</dd>
        </div>
      </dl>
      <p className="sr-only">{lines.join('. ')}</p>
      <p className="mt-3 text-lg">{readout.summary}</p>
      <p className="mt-2 font-mono text-sm tracking-[0.12em] text-[#C9943A]">
        {!holds ? 'RECOVERABLE OVERRIDE · GATE OPEN' : readout.failClosed ? 'FAIL-CLOSED · GATE HOLDS' : 'GATE HOLDS · NOTHING AUTO-OPENS'}
      </p>
      {readout.quorumLabel === QUORUM_INCOMPLETE && (
        <p className="mt-2 text-lg">QUORUM INCOMPLETE. Informational only. Thresholds do not change. The steward decides.</p>
      )}
    </section>
  );
}
