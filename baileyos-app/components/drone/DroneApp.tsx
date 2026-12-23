'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AssuranceReadout } from '@/components/age-gate/AssuranceReadout';
import { EXTERNAL_ISSUER_STATUS, evaluateGate } from '@/lib/age-gate/assurance';
import {
  DEFAULT_CACHE_WARMING_HOURS,
  cacheWarmingWarning,
  darkModeRevocationStatus,
  formatRemainingFreshness,
  isCredentialFresh,
  readCacheWarmingHours,
  readFreshness,
  remainingFreshnessMs,
  writeCacheWarmingHours,
} from '@/lib/age-gate/freshness';
import { readWitnessLog } from '@/lib/age-gate/witness';
import {
  continuityRules,
  detectOperatingMode,
  readConnectionHint,
  resolveDisplayedMode,
  type ModePreview,
  type OperatingMode,
} from '@/lib/drone/continuity';

const PREVIEW_OPTIONS: { id: ModePreview; label: string }[] = [
  { id: 'live', label: 'Live detection' },
  { id: 'online', label: 'Preview Online' },
  { id: 'degraded', label: 'Preview Degraded' },
  { id: 'dark', label: 'Preview Dark' },
];

const TAP = 'inline-flex min-h-12 items-center justify-center rounded border px-4 text-base';

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function modeTone(mode: OperatingMode): string {
  if (mode === 'online') return 'text-emerald-300 border-emerald-400/40';
  if (mode === 'degraded') return 'text-amber-200 border-amber-300/40';
  return 'text-rose-300 border-rose-400/40';
}

export function DroneApp() {
  const [liveMode, setLiveMode] = useState<OperatingMode>('online');
  const [preview, setPreview] = useState<ModePreview>('live');
  const [hintLabel, setHintLabel] = useState('Reading this browser');
  const [now, setNow] = useState(() => Date.now());
  const [obtainedAt, setObtainedAt] = useState<number | null>(null);
  const [warningHours, setWarningHours] = useState(DEFAULT_CACHE_WARMING_HOURS);
  const [witnessCount, setWitnessCount] = useState(0);
  const [stewardReachable, setStewardReachable] = useState(true);

  useEffect(() => {
    function refresh() {
      const nav = navigator as Navigator & {
        connection?: { effectiveType?: string; downlink?: number; rtt?: number; saveData?: boolean };
      };
      const hint = readConnectionHint(nav);
      const next = detectOperatingMode(hint);
      setLiveMode(next);
      const link = hint.online ? 'browser reports online' : 'browser reports offline';
      const extra = hint.effectiveType ? ` · ${hint.effectiveType}` : '';
      setHintLabel(`${link}${extra}`);
    }
    refresh();
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    const connection = (navigator as Navigator & { connection?: EventTarget }).connection;
    connection?.addEventListener?.('change', refresh);
    const tick = window.setInterval(() => setNow(Date.now()), 30_000);
    const store = storage();
    const freshness = readFreshness(store, Date.now());
    setObtainedAt(freshness?.obtainedAt ?? null);
    setWarningHours(readCacheWarmingHours(store));
    setWitnessCount(readWitnessLog(store, Date.now()).length);
    return () => {
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', refresh);
      connection?.removeEventListener?.('change', refresh);
      window.clearInterval(tick);
    };
  }, []);

  const displayed = resolveDisplayedMode(liveMode, preview);
  const rules = useMemo(() => continuityRules(displayed), [displayed]);
  const previewing = preview !== 'live';
  const remainingMs = obtainedAt == null ? 0 : remainingFreshnessMs(obtainedAt, now);
  const fresh = obtainedAt != null && isCredentialFresh(obtainedAt, now);
  const warming = obtainedAt != null && cacheWarmingWarning(remainingMs, warningHours);
  const reachable = displayed === 'dark' ? false : stewardReachable;
  const readout = useMemo(() => evaluateGate({
    source: 'none',
    mode: displayed,
    stewardReachable: reachable,
    priorCredentialPresent: obtainedAt != null,
    pinnedMaterialConnected: false,
    authoritative: {
      issuerConfigured: false,
      issuerTrusted: false,
      signatureValid: false,
      credentialFresh: fresh,
      revoked: null,
    },
  }), [displayed, reachable, obtainedAt, fresh]);

  function updateWarningHours(value: string) {
    const next = writeCacheWarmingHours(storage(), Number(value));
    setWarningHours(next);
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl bg-[#05080f] px-4 py-6 text-[#f2e2c4]">
      <p className="font-mono text-xs tracking-[0.16em] text-[#C9943A]">BAILEYOS · DRONE · Grand Junction, CO</p>
      <h1 className="mt-2 text-3xl text-white">Field continuity</h1>
      <p className="mt-3 text-lg">Online, Degraded, and Dark live here, where field and drone operations happen. Flight telemetry is not configured. This page reads this browser only.</p>

      <nav className="mt-4 grid gap-2 sm:grid-cols-2" aria-label="Related pages">
        <a className={`${TAP} border-[#9ad7ff]/40 text-[#9ad7ff]`} href="/age-gate">Age Gate</a>
        <a className={`${TAP} border-[#9ad7ff]/40 text-[#9ad7ff]`} href="/landing-stone">Landing Stone</a>
        <a className={`${TAP} border-[#9ad7ff]/40 text-[#9ad7ff]`} href="/landing-stone/cockpit">Steward cockpit</a>
        <a className={`${TAP} border-[#9ad7ff]/40 text-[#9ad7ff]`} href="/data-nest">Data Nest</a>
      </nav>

      <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Live continuity">
        <p className="font-mono text-xs tracking-[0.16em] text-[#C9943A]">LIVE DETECTION</p>
        <p className={`mt-2 font-mono text-3xl ${modeTone(liveMode).split(' ')[0]}`}>{continuityRules(liveMode).statusLabel}</p>
        <p className="mt-1 text-lg">{hintLabel}. This is this device, not a drone radio.</p>
        <p className="mt-2 text-lg">Displayed mode: {rules.statusLabel}{previewing ? ' · preview only. Live detection above is unchanged' : ' · following live detection'}.</p>
        <p className="mt-2 text-lg">{rules.summary}</p>
      </section>

      <AssuranceReadout readout={readout} />

      <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Mode preview">
        <h2 className="text-xl text-white">Mode preview</h2>
        <p className="mt-2 text-lg">Use this labeled toggle to inspect how Online, Degraded, and Dark behave. Preview does not change the live detection above.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {PREVIEW_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={preview === option.id}
              onClick={() => setPreview(option.id)}
              className={`${TAP} ${preview === option.id ? 'border-[#C9943A] bg-[#C9943A]/15 text-white' : 'border-[#C9943A]/40 text-[#f2e2c4]'}`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </section>

      <section className="mt-6 grid gap-3 lg:grid-cols-3" aria-label="Three operating modes">
        {(['online', 'degraded', 'dark'] as const).map((mode) => {
          const card = continuityRules(mode);
          return (
            <article key={mode} className={`rounded border p-4 ${modeTone(mode)} ${displayed === mode ? 'bg-white/5' : ''}`}>
              <p className="font-mono text-sm tracking-[0.14em]">{card.statusLabel}</p>
              <p className="mt-2 text-base text-[#f2e2c4]">{card.summary}</p>
              <ul className="mt-3 space-y-1 text-sm text-[#f2e2c4]">
                <li>Live detection: {card.liveDetection}</li>
                <li>Flight telemetry: {card.flightTelemetry}</li>
                <li>RC link: {card.rcLink}</li>
                <li>Live video: {card.liveVideo}</li>
                <li>Cloud sync: {card.cloudSync}</li>
                <li>Human authorization: required</li>
              </ul>
            </article>
          );
        })}
      </section>

      <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Dark mode and freshness">
        <h2 className="text-xl text-white">Dark mode, freshness, and replay</h2>
        <p className="mt-2 text-lg">Dark mode verifies only previously obtained, still-fresh credentials against pinned verification material. Pinned verification material: spec / planned.</p>
        <p className="mt-2 text-lg">Revocation status in Dark mode: {darkModeRevocationStatus()}. Revocation is never treated as Valid while Dark.</p>
        <p className="mt-2 text-lg">72 h freshness bound. {obtainedAt == null ? 'No previously obtained credential is stored. Remaining freshness: none.' : formatRemainingFreshness(remainingMs)}</p>
        <label className="mt-3 grid gap-2 text-lg">
          Cache-warming warning threshold (hours)
          <input
            className="min-h-12 rounded border border-[#C9943A]/40 bg-black/40 px-3 text-white"
            inputMode="numeric"
            name="cacheWarmingHours"
            value={String(warningHours)}
            onChange={(event) => updateWarningHours(event.target.value)}
          />
        </label>
        <p className="mt-2 text-lg">
          {obtainedAt == null
            ? `Cache-warming warning is armed at ${warningHours} h remaining. No credential is stored, so the warning stays idle.`
            : warming
              ? `Cache-warming warning: remaining freshness is inside the ${warningHours} h warning window.`
              : `Cache-warming warning is armed at ${warningHours} h remaining.`}
        </p>
        <p className="mt-2 text-lg">Local-per-node replay protection is bounded by 72 h. A reused presentation on this node is refused inside that window.</p>
        <label className="mt-3 flex min-h-12 items-center gap-3 text-lg">
          <input
            type="checkbox"
            checked={reachable}
            onChange={(event) => setStewardReachable(event.target.checked)}
            disabled={displayed === 'dark'}
          />
          Steward reachable
        </label>
        <p className="mt-2 text-lg">
          {reachable
            ? 'Steward is marked reachable. The gate still holds. Nothing auto-opens.'
            : 'Steward unreachable. Fail-closed. The gate holds. Nothing auto-opens.'}
        </p>
        <p className="mt-2 text-lg">External issuer integration: {EXTERNAL_ISSUER_STATUS}.</p>
        <p className="mt-2 text-lg">Local Witness Log entries on this device: {witnessCount}. Age Gate Clear wipes them.</p>
      </section>

      <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Honest field status">
        <h2 className="text-xl text-white">What runs now</h2>
        <ul className="mt-3 space-y-2 text-lg">
          <li>Live on this device: Online / Degraded / Dark detection from this browser, three-axis readout, and the 72 h freshness bound.</li>
          <li>Not configured: drone telemetry, RC link, live video, external issuer credentials, ZKP circuits, offline WASM verification, and cloud sync.</li>
          <li>Local Witness Log and cache expire after 28 days.</li>
          <li>NO ACTIVE VETO is a status label. It is not a decision.</li>
        </ul>
      </section>

      <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Human authorization">
        <h2 className="text-xl text-white">AI prepares. Human authorizes.</h2>
        <p className="mt-2 text-lg">Steward ABSCS81 decides. Continuity lights inform. They do not open a gate, clear a flight, or write a tamper-evident decision record.</p>
        <p className="mt-2 text-lg">Age threshold checking stays on the Age Gate page. Self-attestation stays on that device.</p>
        <a className={`${TAP} mt-3 w-full border-[#C9943A]/70 text-[#C9943A]`} href="/age-gate">Open Age Gate</a>
      </section>
    </main>
  );
}
