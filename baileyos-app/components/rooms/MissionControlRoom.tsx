'use client';

import React, { useEffect, useState } from 'react';
import { CanonAside } from '@/components/gate/CanonAside';
import {
  COMMAND_ROOMS,
  PENDING_FORMATION,
  formationFromCorridorPayload,
  liveVerifiedPieces,
  pendingPieces,
  type FormationStep,
} from '@/lib/rooms/missionControl';

const CARD = 'rounded-2xl border border-cyan-900/80 bg-[#071018] px-4 py-3';
const TAP = 'inline-flex min-h-12 items-center font-semibold text-cyan-300 underline';

export function MissionControlRoom() {
  const [steps, setSteps] = useState<FormationStep[]>(PENDING_FORMATION);
  const [source, setSource] = useState<'STATIC FRAMING' | 'LIVE READ' | 'PENDING'>('STATIC FRAMING');
  const [note, setNote] = useState('Static framing of the corridor. Live marks stay PENDING until the ruling log is read.');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/landing-stone/corridor', { cache: 'no-store', credentials: 'include' })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok) {
          setSource('PENDING');
          setNote(res.status === 401 ? 'Sign-in required. Corridor marks stay PENDING.' : 'The corridor could not be read. Marks stay PENDING.');
          return;
        }
        const next = formationFromCorridorPayload(body);
        if (!next) {
          setSource('PENDING');
          setNote('The corridor response was not usable. Marks stay PENDING.');
          return;
        }
        setSteps(next);
        setSource('LIVE READ');
        setNote('Corridor marks come from the Landing Stone ruling log. A LIVE mark is not a steward decision.');
      })
      .catch(() => {
        if (cancelled) return;
        setSource('PENDING');
        setNote('The corridor could not be read. Marks stay PENDING.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const live = liveVerifiedPieces(steps);
  const pending = pendingPieces(steps);

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <p className="text-sm font-bold tracking-widest text-cyan-300">MISSION CONTROL · COMMAND ROOM</p>
      <h1 className="mt-2 text-3xl font-bold">Mission Control</h1>
      <p className="mt-4 text-lg text-gray-200">
        This is the operational command room for the active corridor. It shows formation posture and working routes.
        It does not decide, vote, or write a record.
      </p>
      <p className="mt-3 text-sm text-gray-300">Grand Junction, CO. AI prepares, Steward ABSCS81 decides.</p>
      <p className="mt-3 font-mono text-sm text-cyan-200" role="status">Source {source}. {note}</p>

      <section className="mt-8" aria-labelledby="command-rooms">
        <h2 id="command-rooms" className="text-xl font-semibold text-white">Working routes</h2>
        <p className="mt-2 text-sm text-gray-300">These rooms already open behind the existing gate. A working route is not a LIVE data mark.</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {COMMAND_ROOMS.map((room) => (
            <li key={room.href}>
              <a className={`${CARD} block hover:border-cyan-500`} href={room.href}>
                <span className="block text-lg font-semibold text-white">{room.title}</span>
                <span className="mt-1 block text-sm text-gray-300">{room.detail}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8" aria-labelledby="active-corridor">
        <h2 id="active-corridor" className="text-xl font-semibold text-white">Active corridor path</h2>
        <p className="mt-2 text-sm text-gray-300">81 Canon to Steward Review. Order is static framing. Marks stay honest.</p>
        <ol className="mt-4 grid gap-3">
          {steps.map((step, index) => (
            <li key={step.id} className={CARD}>
              <p className="font-mono text-xs tracking-widest text-cyan-300">{String(index + 1).padStart(2, '0')} · {step.posture}</p>
              {step.href ? (
                <a className="mt-1 inline-flex min-h-12 items-center text-lg text-white underline" href={step.href}>{step.name}</a>
              ) : (
                <p className="mt-1 text-lg text-white">{step.name}</p>
              )}
              <p className="font-mono text-sm text-cyan-100">{step.mark}</p>
              {step.reason ? <p className="mt-1 text-sm text-gray-300">{step.reason}</p> : null}
            </li>
          ))}
        </ol>
      </section>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <section className={CARD} aria-labelledby="live-pieces">
          <h2 id="live-pieces" className="text-lg font-semibold text-white">LIVE verified pieces</h2>
          <p className="mt-2 text-sm text-gray-300">LIVE appears only after a successful corridor read. Linked routes stay labeled as static framing until then.</p>
          {live.length === 0 ? (
            <p className="mt-3 text-sm text-gray-200">No LIVE mark yet. This list stays empty until the ruling log is read.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {live.map((step) => (
                <li key={`live-${step.id}`} className="text-sm text-gray-200">
                  <span className="font-semibold text-white">{step.name}</span>
                  <span className="font-mono"> · {step.mark}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className={CARD} aria-labelledby="pending-pieces">
          <h2 id="pending-pieces" className="text-lg font-semibold text-white">PENDING items</h2>
          <p className="mt-2 text-sm text-gray-300">PENDING means the step is not decided, or live status is not wired on this page.</p>
          <ul className="mt-3 space-y-2">
            {pending.map((step) => (
              <li key={`pending-${step.id}`} className="text-sm text-gray-200">
                <span className="font-semibold text-white">{step.name}</span>
                <span className="font-mono"> · {step.mark}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <p className="mt-8"><a className={TAP} href="/living-archive">Open the Living Archive</a></p>
      <p className="mt-2"><a className={TAP} href="/launch">Back to the suite</a></p>
      <div className="mt-6"><CanonAside /></div>
    </main>
  );
}
