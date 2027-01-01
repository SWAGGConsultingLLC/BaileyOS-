'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AssuranceReadout } from '@/components/age-gate/AssuranceReadout';
import {
  EXTERNAL_ISSUER_STATUS,
  ZERO_PII_BOUNDARY,
  evaluateGate,
  stewardOverride,
  type AssuranceReadout as Readout,
} from '@/lib/age-gate/assurance';
import {
  gateHoldReadout,
  isHardVeto,
  isRecoverableException,
  overrideButtonLabel,
  witnessEntryVerified,
} from '@/lib/age-gate/override';
import { clearAgeGateLocalState } from '@/lib/age-gate/localState';
import {
  DEFAULT_THRESHOLD,
  checkAgeThreshold,
  parseBirthYear,
  type ThresholdCheck,
} from '@/lib/age-gate/threshold';
import {
  appendWitnessEntry,
  buildWitnessEntry,
  readWitnessLog,
  type WitnessEntry,
} from '@/lib/age-gate/witness';
import { detectOperatingMode, readConnectionHint, type OperatingMode } from '@/lib/drone/continuity';

const TAP = 'inline-flex min-h-12 items-center justify-center rounded border px-4 text-base';

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function newWitnessId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `w-${Date.now()}`;
}

export function AgeGateApp({ nextPath = null }: { nextPath?: string | null }) {
  const currentYear = new Date().getFullYear();
  const [birthYearText, setBirthYearText] = useState('');
  const [threshold] = useState(DEFAULT_THRESHOLD);
  const [check, setCheck] = useState<ThresholdCheck | null>(null);
  const [authorized, setAuthorized] = useState(false);
  const [loggedAuthority, setLoggedAuthority] = useState(false);
  const [witness, setWitness] = useState<WitnessEntry[]>([]);
  const [liveMode, setLiveMode] = useState<OperatingMode>('online');
  const [note, setNote] = useState('Self-attestation stays in this browser tab. It is never sent.');
  const [steward, setSteward] = useState(false);
  const answered = React.useRef(false);

  useEffect(() => {
    const nav = navigator as Navigator & {
      connection?: { effectiveType?: string; downlink?: number; rtt?: number; saveData?: boolean };
    };
    setLiveMode(detectOperatingMode(readConnectionHint(nav)));
    const current = readWitnessLog(storage(), Date.now());
    setWitness(current);
    void fetch('/api/age-gate/override', { credentials: 'include', cache: 'no-store' })
      .then(async res => {
        const body = await res.json().catch(() => null) as { steward?: unknown } | null;
        setSteward(body?.steward === true);
      })
      .catch(() => setSteward(false));
    const shown = JSON.stringify({ gate: 'age_gate', event: 'shown' });
    void fetch('/api/gate/event', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: shown,
      keepalive: true,
    }).catch(() => undefined);
    const onLeave = () => {
      if (answered.current) return;
      const body = JSON.stringify({ gate: 'age_gate', event: 'backed_out' });
      try {
        if (navigator.sendBeacon) {
          navigator.sendBeacon('/api/gate/event', new Blob([body], { type: 'application/json' }));
          return;
        }
      } catch {
        // Fall through.
      }
      void fetch('/api/gate/event', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
        keepalive: true,
      }).catch(() => undefined);
    };
    window.addEventListener('pagehide', onLeave);
    return () => window.removeEventListener('pagehide', onLeave);
  }, [nextPath]);

  const evaluationTimeUtc = useMemo(() => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'), [check, liveMode, authorized]);
  const overrideContext = useMemo(() => ({
    replayHit: false,
    evaluationTimeUtc,
    bundleAgeHours: null,
  }), [evaluationTimeUtc]);

  const readout: Readout = useMemo(() => evaluateGate({
    source: check ? 'self-attestation' : 'none',
    thresholdOutcome: check?.outcome ?? null,
    mode: liveMode,
    stewardReachable: liveMode !== 'dark',
    authoritative: {
      issuerConfigured: false,
      issuerTrusted: false,
      signatureValid: false,
      credentialFresh: false,
      revoked: null,
    },
  }), [check, liveMode]);
  const hardVeto = isHardVeto(readout, overrideContext);
  const recoverable = isRecoverableException(readout, overrideContext);
  const gateHolds = !(authorized && recoverable && !hardVeto);

  function prepareCheck(event: React.FormEvent) {
    event.preventDefault();
    const year = parseBirthYear(birthYearText, currentYear);
    const next = checkAgeThreshold(year, threshold, currentYear);
    setCheck(next);
    setAuthorized(false);
    setLoggedAuthority(false);
    setNote('Self-attestation fallback prepared. Credential trust is Untrusted. The gate holds until a steward acts under logged authority.');
  }

  function writeWitness(action: WitnessEntry['action']): WitnessEntry {
    const entry = buildWitnessEntry({
      id: newWitnessId(),
      recordedAt: Date.now(),
      action,
      verificationValidity: readout.verificationValidity,
      credentialTrust: readout.credentialTrust,
      operationalAssurance: readout.operationalAssurance,
      failClosed: readout.failClosed,
      mode: liveMode,
    });
    setWitness(appendWitnessEntry(storage(), entry, Date.now()));
    return entry;
  }

  async function authorizeOverride() {
    if (!steward) {
      setNote('Only a signed-in Steward can record an override. The gate holds.');
      return;
    }
    if (!readout.stewardReachable) {
      setNote('Steward unreachable. Fail-closed. The gate holds. Nothing auto-opens.');
      return;
    }
    const decision = stewardOverride({ readout, loggedAuthority, context: overrideContext });
    if (decision.hardVeto) {
      setAuthorized(false);
      setNote('Hard veto. Axis 1 Fail, confirmed revocation, replay, missing UTC time, and a stale bundle cannot be overridden. The gate holds.');
      return;
    }
    if (!decision.allowed) {
      setNote('Override refused. A steward must act under logged authority. No silent override.');
      return;
    }
    const entry = writeWitness(check ? 'self-attestation-acceptance' : 'steward-override');
    if (!witnessEntryVerified(entry) || !decision.opensGate) {
      setAuthorized(false);
      setNote('Override refused. A verified PII-free Witness Log entry is required. The gate holds.');
      return;
    }
    const res = await fetch('/api/age-gate/override', {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        next: nextPath,
        source: check ? 'self-attestation' : 'none',
        thresholdOutcome: check?.outcome ?? null,
        mode: liveMode,
        replayHit: false,
        bundleAgeHours: null,
      }),
    }).catch(() => null);
    if (!res || res.status === 403) {
      setAuthorized(false);
      setNote('Override refused. Only a signed-in Steward can open this gate. No cookie was set.');
      return;
    }
    if (!res.ok) {
      setAuthorized(false);
      setNote('Override could not be recorded. The gate holds.');
      return;
    }
    answered.current = true;
    void fetch('/api/gate/event', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ gate: 'age_gate', event: 'yes' }),
      keepalive: true,
    }).catch(() => undefined);
    setAuthorized(true);
    setNote('Recoverable steward override recorded in the local Witness Log. The three-axis readout is unchanged.');
    if (nextPath) window.location.replace(nextPath);
  }

  function holdGate() {
    setAuthorized(false);
    answered.current = true;
    if (loggedAuthority) writeWitness('hold');
    void fetch('/api/gate/event', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ gate: 'age_gate', event: 'no' }),
      keepalive: true,
    }).catch(() => undefined);
    setNote('Held. A human kept the gate closed.');
  }

  function clearLocal() {
    clearAgeGateLocalState(storage());
    setWitness([]);
    setBirthYearText('');
    setCheck(null);
    setAuthorized(false);
    setLoggedAuthority(false);
    setNote('Cleared. Self-attestation left this tab, and no local Witness Log or cache remains.');
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl bg-[#05080f] px-4 py-6 text-[#f2e2c4]">
      <p className="font-mono text-xs tracking-[0.16em] text-[#C9943A]">BAILEYOS · AGE GATE · Grand Junction, CO</p>
      <h1 className="mt-2 text-3xl text-white">Age Gate OS</h1>
      <p className="mt-3 text-lg">{ZERO_PII_BOUNDARY}</p>
      <p className="mt-2 text-lg">Local Witness Log entries expire after 28 days. Birth year is never stored.</p>

      <nav className="mt-4 grid gap-2 sm:grid-cols-2" aria-label="Related pages">
        <a className={`${TAP} border-[#9ad7ff]/40 text-[#9ad7ff]`} href="/drone">Drone continuity</a>
        <a className={`${TAP} border-[#9ad7ff]/40 text-[#9ad7ff]`} href="/landing-stone">Landing Stone</a>
        <a className={`${TAP} border-[#9ad7ff]/40 text-[#9ad7ff]`} href="/landing-stone/cockpit">Steward cockpit</a>
        <a className={`${TAP} border-[#9ad7ff]/40 text-[#9ad7ff]`} href="/data-nest">Data Nest</a>
      </nav>

      <AssuranceReadout readout={readout} gateHolds={gateHolds} />

      <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Authoritative path">
        <h2 className="text-xl text-white">Authoritative path</h2>
        <p className="mt-2 text-lg">Authoritative age evidence comes from a credential signed by a trusted external issuer.</p>
        <p className="mt-2 text-lg">External issuer integration: {EXTERNAL_ISSUER_STATUS}.</p>
        <p className="mt-2 text-lg">ZKP circuits and offline WASM verification stay blocked. AG-TRUST-001 is ratified. External issuer integration is awaiting the external issuer key.</p>
      </section>

      <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Continuity reference">
        <p className="font-mono text-xs tracking-[0.16em] text-[#C9943A]">CONTINUITY</p>
        <p className="mt-2 text-lg">Online / Degraded / Dark lives on the Drone page. This device currently reads {liveMode.toUpperCase()}.</p>
        <a className={`${TAP} mt-3 w-full border-[#C9943A]/70 text-[#C9943A]`} href="/drone">Open Drone continuity</a>
      </section>

      <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Self-attestation fallback">
        <h2 className="text-xl text-white">Self-attestation fallback</h2>
        <p className="mt-2 text-lg">User-entered birth year is permitted only as an explicitly labeled self-attestation fallback. Default threshold is {threshold}. Year-only input cannot confirm a birthday.</p>
        <p className="mt-2 text-lg">Self-attestation maps only to Credential trust: Untrusted and Operational assurance: Requires steward review. It never auto-clears an authoritative gate.</p>
        <form className="mt-4 grid gap-3" onSubmit={prepareCheck}>
          <label className="grid gap-2 text-lg">
            Birth year · self-attestation fallback
            <input
              className="min-h-12 rounded border border-[#C9943A]/40 bg-black/40 px-3 text-white"
              inputMode="numeric"
              autoComplete="off"
              name="birthYear"
              value={birthYearText}
              onChange={(event) => setBirthYearText(event.target.value)}
              maxLength={4}
            />
          </label>
          <p className="text-sm">This value stays in memory. It is never sent.</p>
          <button className={`${TAP} border-[#C9943A] bg-[#C9943A]/15 text-white`} type="submit">Prepare self-attestation check</button>
        </form>
      </section>

      <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Human authorization">
        <h2 className="text-xl text-white">AI prepares. Human authorizes.</h2>
        <p className="mt-2 text-lg">{check?.recommendation ?? 'Prepare a self-attestation fallback, or wait for a trusted external issuer credential.'}</p>
        <p className="mt-2 text-lg">Axis 1 Fail, confirmed revocation, a replay hit, missing or invalid UTC time, and a stale bundle are hard vetoes. A steward override cannot open those. Recoverable exceptions, such as Untrusted self-attestation with Axis 1 Pass, need logged authority and a verified PII-free Witness Log entry.</p>
        <p className="mt-2 text-lg">Steward ABSCS81 decides. A prepared check is not a decision. NO ACTIVE VETO is a status label, not an opening.</p>
        {steward ? (
          <label className="mt-3 flex min-h-12 items-center gap-3 text-lg">
            <input
              type="checkbox"
              checked={loggedAuthority}
              onChange={(event) => setLoggedAuthority(event.target.checked)}
            />
            Steward acts under logged authority
          </label>
        ) : (
          <p className="mt-3 text-lg">Only a signed-in Steward can record an override. A visitor cannot open this gate.</p>
        )}
        <p role="status" className="mt-2 text-lg">{note}</p>
        <p className="mt-2 font-mono text-sm tracking-[0.12em] text-[#C9943A]">{gateHoldReadout({ gateHolds, overrideLogged: authorized, hardVeto })}</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {steward ? (
            <button
              type="button"
              onClick={() => void authorizeOverride()}
              disabled={!readout.stewardReachable || hardVeto || !recoverable || authorized}
              className={`${TAP} border-emerald-400/50 text-emerald-200 disabled:opacity-40`}
            >
              {authorized ? 'Override already recorded' : overrideButtonLabel({ stewardReachable: readout.stewardReachable, hardVeto, recoverable })}
            </button>
          ) : null}
          <button type="button" onClick={holdGate} className={`${TAP} border-rose-400/50 text-rose-200`}>
            Hold
          </button>
        </div>
      </section>

      <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Witness Log">
        <h2 className="text-xl text-white">Local Witness Log</h2>
        <p className="mt-2 text-lg">Every steward override, including self-attestation acceptance, writes a PII-free evidence entry. Entries expire after 28 days. Raw external issuer signatures, birth years, and linkable nullifiers do not survive past 28 days.</p>
        {witness.length === 0 ? (
          <p className="mt-3 text-lg">The local Witness Log is empty.</p>
        ) : (
          <ul className="mt-3 space-y-2 font-mono text-sm">
            {witness.map((entry) => (
              <li key={entry.id} className="border border-[#C9943A]/30 p-3">
                <p>{entry.action}</p>
                <p>Verification validity: {entry.verificationValidity}</p>
                <p>Credential trust: {entry.credentialTrust}</p>
                <p>Operational assurance: {entry.operationalAssurance}</p>
                <p>authority {entry.authority}</p>
                <p>recorded {new Date(entry.recordedAt).toISOString()}</p>
                <p>expires {new Date(entry.expiresAt).toISOString()}</p>
              </li>
            ))}
          </ul>
        )}
        <button type="button" onClick={clearLocal} className={`${TAP} mt-3 w-full border-[#C9943A]/70 text-[#C9943A]`}>
          Clear
        </button>
      </section>

      <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Honest status">
        <h2 className="text-xl text-white">What runs now</h2>
        <ul className="mt-3 space-y-2 text-lg">
          <li>Live on this device: three-axis readout, self-attestation fallback, logged steward override, and the 28-day local Witness Log.</li>
          <li>External issuer integration: {EXTERNAL_ISSUER_STATUS}.</li>
          <li>Not configured: ZKP circuits, offline WASM verification, cloud sync, and a server age row.</li>
          <li>Landing Stone and Data Nest stay separate. This page does not write a tamper-evident decision record.</li>
        </ul>
      </section>
    </main>
  );
}
