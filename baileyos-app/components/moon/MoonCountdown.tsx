'use client';

import { useEffect, useState } from 'react';
import {
  MOON_COUNTDOWN_DAYS,
  MOON_COUNTDOWN_HOURS,
  MOON_COUNTDOWN_MINUTES,
  MOON_COUNTDOWN_SECONDS,
} from '@/lib/moon/copy';
import { moonCountdown, type MoonCountdown as Countdown } from '@/lib/moon/cycle';

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function MoonCountdown({ initialNow }: { initialNow: string }) {
  const [now, setNow] = useState(() => new Date(initialNow));

  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const value: Countdown = moonCountdown(now);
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
