'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { detectOperatingMode, readConnectionHint, type OperatingMode } from '@/lib/drone/continuity';
import {
  CACHE_KEY,
  RETENTION_DAYS,
  buildCachedOutcome,
  clearCache,
  readCache,
  writeCache,
  type CachedOutcome,
} from '@/lib/age-gate/retention';
import {
  DEFAULT_THRESHOLD,
  canAuthorizeOpen,
  checkAgeThreshold,
  parseBirthYear,
  type ThresholdCheck,
} from '@/lib/age-gate/threshold';

const TAP = 'inline-flex min-h-12 items-center justify-center rounded border px-4 text-base';

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function AgeGateApp() {
  const currentYear = new Date().getFullYear();
  const [birthYearText, setBirthYearText] = useState('');
  const [threshold] = useState(DEFAULT_THRESHOLD);
  const [check, setCheck] = useState<ThresholdCheck | null>(null);
  const [authorized, setAuthorized] = useState(false);
  const [remember, setRemember] = useState(false);
  const [cached, setCached] = useState<CachedOutcome | null>(null);
  const [liveMode, setLiveMode] = useState<OperatingMode>('online');
  const [note, setNote] = useState('Birth year stays in this browser tab. It is never sent.');

  useEffect(() => {
    const nav = navigator as Navigator & {
      connection?: { effectiveType?: string; downlink?: number; rtt?: number; saveData?: boolean };
    };
    setLiveMode(detectOperatingMode(readConnectionHint(nav)));
    setCached(readCache(storage(), Date.now()));
  }, []);

  const recommendation = check?.recommendation ?? 'Enter a birth year to prepare a threshold check.';
  const canOpen = check ? canAuthorizeOpen(check.outcome) : false;

  const cacheLine = useMemo(() => {
    if (!cached) return `No local outcome is stored. Optional local state expires after ${RETENTION_DAYS} days.`;
    const until = new Date(cached.expiresAt).toISOString().slice(0, 10);
    return `Local outcome ${cached.outcome} · threshold ${cached.threshold} · expires ${until}. Birth year is not stored.`;
  }, [cached]);

  function prepareCheck(event: React.FormEvent) {
    event.preventDefault();
    const year = parseBirthYear(birthYearText, currentYear);
    const next = checkAgeThreshold(year, threshold, currentYear);
    setCheck(next);
    setAuthorized(false);
    setNote(next.recommendation);
  }

  function authorizeOpen() {
    if (!check || !canAuthorizeOpen(check.outcome)) return;
    setAuthorized(true);
    setNote('Human authorized. The prepared check did not decide.');
    if (remember && check.outcome !== 'invalid') {
      const entry = buildCachedOutcome({
        outcome: check.outcome,
        threshold,
        recordedAt: Date.now(),
        mode: liveMode,
        authorized: true,
      });
      writeCache(storage(), entry);
      setCached(entry);
    }
  }

  function holdGate() {
    setAuthorized(false);
    setNote('Held. A human kept the gate closed.');
    if (remember && check && check.outcome !== 'invalid') {
      const entry = buildCachedOutcome({
        outcome: check.outcome,
        threshold,
        recordedAt: Date.now(),
        mode: liveMode,
        authorized: false,
      });
      writeCache(storage(), entry);
      setCached(entry);
    }
  }

  function clearLocal() {
    clearCache(storage());
    setCached(null);
    setBirthYearText('');
    setCheck(null);
    setAuthorized(false);
    setRemember(false);
    setNote('Cleared. Birth year left this tab, and no local outcome remains.');
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl bg-[#05080f] px-4 py-6 text-[#f2e2c4]">
      <p className="font-mono text-xs tracking-[0.16em] text-[#C9943A]">BAILEYOS · AGE GATE · Grand Junction, CO</p>
      <h1 className="mt-2 text-3xl text-white">On-device age threshold</h1>
      <p className="mt-3 text-lg">Delta Zero: birth year stays in this browser memory. It is never sent over the network. Zero PII is stored. Optional local state expires after 28 days.</p>

      <nav className="mt-4 grid gap-2 sm:grid-cols-2" aria-label="Related pages">
        <a className={`${TAP} border-[#9ad7ff]/40 text-[#9ad7ff]`} href="/drone">Drone continuity</a>
        <a className={`${TAP} border-[#9ad7ff]/40 text-[#9ad7ff]`} href="/landing-stone">Landing Stone</a>
        <a className={`${TAP} border-[#9ad7ff]/40 text-[#9ad7ff]`} href="/landing-stone/cockpit">Steward cockpit</a>
        <a className={`${TAP} border-[#9ad7ff]/40 text-[#9ad7ff]`} href="/data-nest">Data Nest</a>
      </nav>

      <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Continuity reference">
        <p className="font-mono text-xs tracking-[0.16em] text-[#C9943A]">CONTINUITY</p>
        <p className="mt-2 text-lg">Online / Degraded / Dark lives on the Drone page. This device currently reads {liveMode.toUpperCase()}.</p>
        <a className={`${TAP} mt-3 w-full border-[#C9943A]/70 text-[#C9943A]`} href="/drone">Open Drone continuity</a>
      </section>

      <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Threshold check">
        <h2 className="text-xl text-white">Threshold check</h2>
        <p className="mt-2 text-lg">Default threshold is {threshold}. Year-only input cannot confirm a birthday, so the threshold year is a boundary that a human must decide.</p>
        <form className="mt-4 grid gap-3" onSubmit={prepareCheck}>
          <label className="grid gap-2 text-lg">
            Birth year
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
          <button className={`${TAP} border-[#C9943A] bg-[#C9943A]/15 text-white`} type="submit">Prepare check</button>
        </form>
      </section>

      <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Human authorization">
        <h2 className="text-xl text-white">AI prepares. Human authorizes.</h2>
        <p className="mt-2 text-lg">{recommendation}</p>
        <p className="mt-2 text-lg">Steward ABSCS81 decides. A prepared check is not a decision. NO ACTIVE VETO is a status label, not an opening.</p>
        <p role="status" className="mt-2 text-lg">{note}</p>
        <p className="mt-2 font-mono text-sm tracking-[0.12em] text-[#C9943A]">{authorized ? 'AUTHORIZED' : 'HELD'}</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={!canOpen}
            onClick={authorizeOpen}
            className={`${TAP} border-emerald-400/50 text-emerald-200 disabled:opacity-40`}
          >
            Human authorizes
          </button>
          <button type="button" onClick={holdGate} className={`${TAP} border-rose-400/50 text-rose-200`}>
            Hold
          </button>
        </div>
      </section>

      <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Local 28-day state">
        <h2 className="text-xl text-white">Optional 28-day local state</h2>
        <label className="mt-3 flex min-h-12 items-center gap-3 text-lg">
          <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
          Remember the outcome on this device for {RETENTION_DAYS} days. Do not store birth year.
        </label>
        <p className="mt-2 text-lg">{cacheLine}</p>
        <p className="mt-1 font-mono text-xs text-[#C9943A]">Storage key {CACHE_KEY}</p>
        <button type="button" onClick={clearLocal} className={`${TAP} mt-3 w-full border-[#C9943A]/70 text-[#C9943A]`}>
          Clear
        </button>
      </section>

      <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Honest status">
        <h2 className="text-xl text-white">What runs now</h2>
        <ul className="mt-3 space-y-2 text-lg">
          <li>Live on this device: birth-year threshold check, human authorization, optional 28-day local outcome.</li>
          <li>Not configured: external ZKP oracle, cloud sync, and a server age row.</li>
          <li>Landing Stone and Data Nest stay separate. This page does not write a tamper-evident decision record.</li>
        </ul>
      </section>
    </main>
  );
}
