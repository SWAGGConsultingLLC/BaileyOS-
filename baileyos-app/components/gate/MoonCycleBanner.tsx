'use client';

import { useEffect, useState } from 'react';
import {
  MOON_CYCLE_DURING_HEADLINE,
  MOON_CYCLE_HEADLINE,
  MOON_CYCLE_PAID_NOTE,
  moonCycleCountdown,
  moonCyclePhase,
  type MoonCycleCountdown,
} from '@/lib/seo/moonCycle';

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function Countdown({ value }: { value: MoonCycleCountdown }) {
  const units = [
    { label: 'Days', amount: String(value.days) },
    { label: 'Hours', amount: pad(value.hours) },
    { label: 'Minutes', amount: pad(value.minutes) },
    { label: 'Seconds', amount: pad(value.seconds) },
  ];
  return (
    <div className="moon-cycle-count" role="timer" aria-live="polite" aria-label="Countdown to January 1, 2027">
      {units.map(unit => (
        <div className="moon-cycle-unit" key={unit.label}>
          <span className="moon-cycle-amount">{unit.amount}</span>
          <span className="moon-cycle-label">{unit.label}</span>
        </div>
      ))}
    </div>
  );
}

export function MoonCycleBanner({ initialNow }: { initialNow: string }) {
  const [now, setNow] = useState(() => new Date(initialNow));

  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const phase = moonCyclePhase(now);
  if (phase === 'after') return null;

  return (
    <aside className="moon-cycle" aria-labelledby="moon-cycle-title">
      <p className="moon-cycle-kicker" id="moon-cycle-title">Free moon cycle</p>
      {phase === 'before' ? (
        <>
          <p className="moon-cycle-copy">{MOON_CYCLE_HEADLINE}</p>
          <p className="moon-cycle-lead">The free cycle opens January 1, 2027.</p>
          <Countdown value={moonCycleCountdown(now)} />
        </>
      ) : (
        <p className="moon-cycle-copy">{MOON_CYCLE_DURING_HEADLINE}</p>
      )}
      <p className="moon-cycle-note">{MOON_CYCLE_PAID_NOTE}</p>
      <p className="moon-cycle-note">
        <a href="/moon">Open the 28-day moon calendar</a>
      </p>
    </aside>
  );
}
