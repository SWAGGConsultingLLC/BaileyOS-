import React from 'react';
import { CanonAside } from '@/components/gate/CanonAside';
import { LivingArchiveFishGame } from '@/components/rooms/LivingArchiveFishGame';
import {
  ARCHIVE_DOCTRINE,
  ARCHIVE_PANELS,
  ARCHIVE_READ_ONLY_LINKS,
  ARCHIVE_RETENTION_DAYS,
} from '@/lib/rooms/livingArchive';
import { PRIZE_NOTE } from '@/lib/rooms/fishGame';

const CARD = 'rounded-2xl border border-[#C9943A]/50 bg-[#120e08] px-4 py-3';
const TAP = 'inline-flex min-h-12 items-center font-semibold text-[#f2e2c4] underline';

export function LivingArchiveRoom() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <p className="text-sm font-bold tracking-widest text-[#C9943A]">LIVING ARCHIVE · FISH GAME</p>
      <h1 className="mt-2 text-3xl font-bold">Living Archive</h1>
      <p className="mt-4 text-lg text-gray-200">
        Signed-in members who passed the 18+ step can play the orbiting fish game here.
        Playing never opens the Age Gate, never skips LinkedIn sign-in, and never writes an age row.
      </p>
      <p className="mt-3 text-sm text-gray-300">{ARCHIVE_DOCTRINE}</p>
      <p className="mt-3 text-sm text-[#C9943A]">{PRIZE_NOTE}</p>

      <LivingArchiveFishGame signInNext="/living-archive" />

      <section className={`mt-8 ${CARD}`} aria-labelledby="retention-cycle">
        <h2 id="retention-cycle" className="text-xl font-semibold text-white">28-day lunar retention cycle</h2>
        <p className="mt-2 text-lg text-gray-200">
          Retention in this suite is {ARCHIVE_RETENTION_DAYS} days. That is the lunar cycle used for local outcomes,
          witness entries, and handover metadata.
        </p>
        <p className="mt-2 text-sm text-gray-300">
          This room states the cycle. It does not list a current cycle date, because no live cycle clock is wired here.
        </p>
        <p className="mt-3 font-mono text-sm text-[#C9943A]">STATIC FRAMING · {ARCHIVE_RETENTION_DAYS}-day retention</p>
      </section>

      <section className="mt-8" aria-labelledby="archive-overview">
        <h2 id="archive-overview" className="text-xl font-semibold text-white">Closed cycles and archived records</h2>
        <ul className="mt-4 grid gap-3">
          {ARCHIVE_PANELS.filter((panel) => panel.id !== 'retention-cycle').map((panel) => (
            <li key={panel.id} className={CARD}>
              <p className="font-mono text-xs tracking-widest text-[#C9943A]">{panel.status}</p>
              <h3 className="mt-1 text-lg font-semibold text-white">{panel.title}</h3>
              <p className="mt-2 text-sm text-gray-300">{panel.detail}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8" aria-labelledby="read-only-links">
        <h2 id="read-only-links" className="text-xl font-semibold text-white">Read-only links</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {ARCHIVE_READ_ONLY_LINKS.map((link) => (
            <li key={link.href}>
              <a className={`${CARD} block hover:border-[#C9943A]`} href={link.href}>
                <span className="block text-lg font-semibold text-white">{link.title}</span>
                <span className="mt-1 block text-sm text-gray-300">{link.detail}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className={`mt-8 ${CARD}`} aria-labelledby="archive-doctrine">
        <h2 id="archive-doctrine" className="text-lg font-semibold text-white">Doctrine</h2>
        <p className="mt-2 text-lg text-gray-200">{ARCHIVE_DOCTRINE}</p>
        <p className="mt-2 text-sm text-gray-300">This archive does not record a vote, a timestamp, or a steward act.</p>
      </section>

      <p className="mt-8"><a className={TAP} href="/mission-control">Open Mission Control</a></p>
      <p className="mt-2"><a className="inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="/launch">Back to the suite</a></p>
      <div className="mt-6"><CanonAside /></div>
    </main>
  );
}
