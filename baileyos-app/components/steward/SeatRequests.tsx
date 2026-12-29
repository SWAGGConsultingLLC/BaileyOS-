'use client';

import React, { useEffect, useState } from 'react';
import { suiteSupabase } from '@/lib/supabaseBrowser';

type Pending = { subjectId: string; roomPath: string | null; status: string };

export function SeatRequests() {
  const [pending, setPending] = useState<Pending[] | null>(null);
  const [note, setNote] = useState('Reading seat requests.');

  async function token(): Promise<string | null> {
    const client = suiteSupabase();
    if (!client) return null;
    const { data } = await client.auth.getSession();
    return data.session?.access_token ?? null;
  }

  async function load() {
    const bearer = await token();
    if (!bearer) {
      setNote('Sign in required.');
      return;
    }
    const res = await fetch('/api/steward/seats', {
      headers: { authorization: `Bearer ${bearer}` },
      cache: 'no-store',
    });
    const body = await res.json().catch(() => ({}));
    if (res.status === 403) {
      setNote('Steward only');
      setPending(null);
      return;
    }
    if (!res.ok || !Array.isArray(body.pending)) {
      setNote(res.status === 401 ? 'Sign in required.' : 'The requests could not be read.');
      return;
    }
    setPending(body.pending);
    setNote(body.pending.length === 0 ? 'No seat requests are waiting.' : '');
  }

  useEffect(() => {
    void load();
  }, []);

  async function decide(subjectId: string, act: 'approve' | 'hold' | 'veto') {
    const bearer = await token();
    if (!bearer) {
      setNote('Sign in required.');
      return;
    }
    const res = await fetch('/api/steward/seats', {
      method: 'POST',
      headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
      body: JSON.stringify({ subjectId, act }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setNote(typeof body.error === 'string' ? body.error : 'The request could not be saved.');
      return;
    }
    await load();
  }

  return (
    <section className="mt-10" aria-labelledby="seat-requests-title">
      <h2 id="seat-requests-title" className="text-2xl font-bold">Seat requests</h2>
      <p className="mt-2 text-gray-300">Approve gives a seat. Hold and Veto do not. None of these make someone the Steward.</p>
      {note && <p className="mt-3 text-amber-100" role="status">{note}</p>}
      {pending && pending.length > 0 && (
        <ul className="mt-4 space-y-4">
          {pending.map(row => (
            <li key={row.subjectId} className="rounded-2xl border border-gray-800 px-4 py-3">
              <p className="font-semibold text-white">A signed-in person asked for a seat.</p>
              <p className="mt-1 text-sm text-gray-300">{row.roomPath ? `They tried to open ${row.roomPath}.` : 'They did not name a room.'}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button className="inline-flex min-h-12 items-center rounded-lg bg-white px-4 font-semibold text-black" type="button" onClick={() => { void decide(row.subjectId, 'approve'); }}>Approve</button>
                <button className="inline-flex min-h-12 items-center rounded-lg border border-gray-500 px-4 font-semibold text-white" type="button" onClick={() => { void decide(row.subjectId, 'hold'); }}>Hold</button>
                <button className="inline-flex min-h-12 items-center rounded-lg border border-gray-500 px-4 font-semibold text-white" type="button" onClick={() => { void decide(row.subjectId, 'veto'); }}>Veto</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
