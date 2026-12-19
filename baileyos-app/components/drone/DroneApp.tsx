'use client';

import React, { useEffect, useMemo, useState } from 'react';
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

function modeTone(mode: OperatingMode): string {
  if (mode === 'online') return 'text-emerald-300 border-emerald-400/40';
  if (mode === 'degraded') return 'text-amber-200 border-amber-300/40';
  return 'text-rose-300 border-rose-400/40';
}

export function DroneApp() {
  const [liveMode, setLiveMode] = useState<OperatingMode>('online');
  const [preview, setPreview] = useState<ModePreview>('live');
  const [hintLabel, setHintLabel] = useState('Reading this browser');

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
    return () => {
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', refresh);
      connection?.removeEventListener?.('change', refresh);
    };
  }, []);

  const displayed = resolveDisplayedMode(liveMode, preview);
  const rules = useMemo(() => continuityRules(displayed), [displayed]);
  const previewing = preview !== 'live';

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
        <p className="mt-2 text-lg">Displayed mode: {rules.statusLabel}{previewing ? ' · preview only' : ' · following live detection'}.</p>
        <p className="mt-2 text-lg">{rules.summary}</p>
      </section>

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

      <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Honest field status">
        <h2 className="text-xl text-white">What runs now</h2>
        <ul className="mt-3 space-y-2 text-lg">
          <li>Live on this device: Online / Degraded / Dark detection from this browser.</li>
          <li>Not configured: drone telemetry, RC link, live video, external ZKP oracle, and cloud sync.</li>
          <li>Local cache, if a later field log is added, expires after 28 days.</li>
          <li>NO ACTIVE VETO is a status label. It is not a decision.</li>
        </ul>
      </section>

      <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Human authorization">
        <h2 className="text-xl text-white">AI prepares. Human authorizes.</h2>
        <p className="mt-2 text-lg">Steward ABSCS81 decides. Continuity lights inform. They do not open a gate, clear a flight, or write a tamper-evident decision record.</p>
        <p className="mt-2 text-lg">Age threshold checking stays on the Age Gate page. Birth year stays on that device.</p>
        <a className={`${TAP} mt-3 w-full border-[#C9943A]/70 text-[#C9943A]`} href="/age-gate">Open Age Gate</a>
      </section>
    </main>
  );
}
