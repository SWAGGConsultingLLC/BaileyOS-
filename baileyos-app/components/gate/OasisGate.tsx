'use client';

import React, { useEffect } from 'react';
import { CanonAside } from '@/components/gate/CanonAside';

function record(event: 'shown' | 'yes' | 'backed_out') {
  const body = JSON.stringify({ gate: 'vercel_oasis', event });
  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: 'application/json' });
      if (navigator.sendBeacon('/api/gate/event', blob)) return;
    }
  } catch {
    // Fall through to fetch.
  }
  void fetch('/api/gate/event', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => undefined);
}

export function OasisGate({ next }: { next: string }) {
  const answered = React.useRef(false);
  useEffect(() => {
    record('shown');
    const onLeave = () => {
      if (!answered.current) record('backed_out');
    };
    window.addEventListener('pagehide', onLeave);
    return () => window.removeEventListener('pagehide', onLeave);
  }, []);

  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <p className="text-sm font-bold tracking-widest text-[#C9943A]">18+</p>
      <h1 className="mt-2 text-3xl font-bold">Before the Living Archive or Mission Control</h1>
      <p className="mt-4 text-lg text-gray-200">You are signed in. Those two rooms open after you confirm you are 18 or older. This step does not save an age row.</p>
      <form className="mt-6 flex flex-wrap gap-3" method="post" action="/api/gate/oasis">
        <input type="hidden" name="next" value={next} />
        <button
          className="inline-flex min-h-12 items-center rounded-lg bg-white px-4 font-semibold text-black"
          type="submit"
          name="confirm"
          value="18"
          onClick={() => { answered.current = true; record('yes'); }}
        >
          I am 18 or older
        </button>
        <button
          className="inline-flex min-h-12 items-center rounded-lg border border-white/40 px-4 font-semibold text-white"
          type="submit"
          name="confirm"
          value="no"
          onClick={() => { answered.current = true; record('backed_out'); }}
        >
          No, back out
        </button>
      </form>
      <p className="mt-6"><a className="inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="/launch">Back to the suite</a></p>
      <div className="mt-6"><CanonAside /></div>
    </main>
  );
}
