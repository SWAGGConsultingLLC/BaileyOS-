'use client';

import { useEffect, useRef, useState } from 'react';
import {
  MOON_COUNTDOWN_DAYS,
  MOON_COUNTDOWN_HOURS,
  MOON_COUNTDOWN_MINUTES,
  MOON_COUNTDOWN_SECONDS,
} from '@/lib/moon/copy';
import { moonCountdown, moonCountdownShouldReload, type MoonCountdown as Countdown } from '@/lib/moon/cycle';

const RELOAD_KEY = 'baileyos_moon_open_reload';
const RELOAD_GUARD_MS = 15000;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function alreadyReloaded(flag: { current: boolean }): boolean {
  if (flag.current) return true;
  try {
    const at = Number(sessionStorage.getItem(RELOAD_KEY));
    return Number.isFinite(at) && Date.now() - at < RELOAD_GUARD_MS;
  } catch {
    return false;
  }
}

function markReloaded(flag: { current: boolean }): void {
  flag.current = true;
  try {
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    /* the in-memory flag still keeps this visit from reloading twice */
  }
}

export function MoonCountdown({ initialNow }: { initialNow: string }) {
  const [now, setNow] = useState(() => new Date(initialNow));
  const reloaded = useRef(false);

  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const value: Countdown = moonCountdown(now);

  useEffect(() => {
    if (!moonCountdownShouldReload(value.totalMs, alreadyReloaded(reloaded))) return;
    markReloaded(reloaded);
    window.location.reload();
  }, [value.totalMs]);

  const units = [
    { label: MOON_COUNTDOWN_DAYS, amount: String(value.days) },
    { label: MOON_COUNTDOWN_HOURS, amount: pad(value.hours) },
    { label: MOON_COUNTDOWN_MINUTES, amount: pad(value.minutes) },
    { label: MOON_COUNTDOWN_SECONDS, amount: pad(value.seconds) },
  ];

  return (
    <div className="moon-count" role="timer" aria-live="polite" aria-label="Countdown to January 1, 2027">
      {units.map(unit => (
        <div className="moon-count-unit" key={unit.label}>
          <span className="moon-count-amount">{unit.amount}</span>
          <span className="moon-count-label">{unit.label}</span>
        </div>
      ))}
    </div>
  );
}
