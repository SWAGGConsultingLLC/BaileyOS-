import React from 'react';
import { LAUNCH_ROOMS } from '@/lib/gate/policy';
import { CanonAside } from '@/components/gate/CanonAside';

export function SuiteLauncher() {
  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_16rem]">
      <section aria-labelledby="suite-rooms">
        <h1 id="suite-rooms" className="text-3xl font-bold">BaileyOS</h1>
        <p className="mt-3 text-lg text-gray-200">You are signed in. Choose a room. The Canon stays open beside this list.</p>
        <ul className="mt-6 space-y-3">
          {LAUNCH_ROOMS.map(room => (
            <li key={room.href}>
              <a className="block rounded-2xl border border-gray-800 px-4 py-3 hover:border-gray-600" href={room.href}>
                <span className="block text-lg font-semibold text-white">{room.title}</span>
                <span className="mt-1 block text-sm text-gray-300">{room.detail}</span>
              </a>
            </li>
          ))}
        </ul>
        <a className="mt-6 inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="/">360° Brewing map</a>
      </section>
      <CanonAside />
    </div>
  );
}
