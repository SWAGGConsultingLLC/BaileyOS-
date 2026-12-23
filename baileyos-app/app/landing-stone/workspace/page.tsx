'use client';

import React, { useEffect, useState } from 'react';
import { HandoverBrief } from '@/components/landing-stone/HandoverBrief';
import type { HandoverFields, HandoverView } from '@/lib/landing-stone/handover';
import { suiteSupabase } from '@/lib/supabaseBrowser';

type Step = { id: string; name: string; mark: string; href?: string; reason?: string };
type Seat = {
  seat: string;
  filled: boolean;
  provider: string | null;
  status: string;
  source: string;
  vote: string;
};
type Tag = { id: string; name: string; enabled: boolean };
type WitnessEntry = {
  sequence: number | null;
  record: string | null;
  previous: string | null;
  ruling: string | null;
  created: string | null;
};
type Deck = {
  location?: string;
  canon?: { href?: string; price?: string; signIn?: boolean; logging?: boolean };
  corridor?: Step[];
  landing?: { source?: string; mark?: string; reason?: string; activated?: boolean; consensus?: string; consensusNote?: string };
  seats?: Seat[];
  availableTags?: Tag[];
  witness?: { source?: string; mark?: string; reason?: string; entries?: WitnessEntry[] };
  steward?: boolean;
  panel?: { writable?: boolean; acts?: string[]; note?: string } | null;
  handover?: HandoverView;
  handoverEditor?: { writable?: boolean; note?: string } | null;
  note?: string;
};

const FALLBACK_STEPS: Step[] = [
  { id: 'canon', name: '81 Canon', mark: 'linked', href: 'https://os.swaggconsulting.com/canon' },
  { id: 'signal-ark', name: 'Signal Ark', mark: 'linked', href: '/signal-ark' },
  { id: 'landing-stone', name: 'Landing Stone', mark: 'SAMPLE · PENDING' },
  { id: 'type-check', name: 'Type Check', mark: 'PENDING' },
  { id: 'replay-validation', name: 'Replay Validation', mark: 'PENDING' },
  { id: 'witness-log', name: 'Witness Log', mark: 'PENDING' },
  { id: 'independent-verification', name: 'Independent Verification', mark: 'PENDING' },
  { id: 'steward-review', name: 'Steward Review', mark: 'PENDING', reason: 'Only Brian decides.' },
];

const TAP = 'inline-flex min-h-12 items-center rounded border border-[#C9943A]/70 px-4 text-lg text-[#f2e2c4]';

export default function WorkspacePage() {
  const [deck, setDeck] = useState<Deck | null>(null);
  const [note, setNote] = useState('Reading the shared Landing Stone state.');
  const [handoverNote, setHandoverNote] = useState('');
  const [savingHandover, setSavingHandover] = useState(false);
  const [token, setToken] = useState('');

  async function load(bearer = token) {
    const res = await fetch('/api/landing-stone/workspace', {
      cache: 'no-store',
      credentials: 'include',
      headers: bearer ? { authorization: `Bearer ${bearer}` } : {},
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setDeck(null);
      setNote(res.status === 401 ? 'Sign-in required.' : 'The workspace could not be read.');
      return;
    }
    setDeck(body);
    setNote(typeof body.note === 'string' ? body.note : 'Sign-in does not activate the Landing Stone, mark consensus, or authorize a live write.');
  }

  useEffect(() => {
    const client = suiteSupabase();
    if (!client) {
      load('');
      return;
    }
    client.auth.getSession().then(({ data }) => {
      const next = data.session?.access_token || '';
      setToken(next);
      load(next);
    }).catch(() => load(''));
  }, []);

  async function stewardAct(act: string) {
    setNote('Checking steward access. This workspace does not write.');
    const res = await fetch('/api/landing-stone/workspace', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ act }),
    });
    const body = await res.json().catch(() => ({}));
    setNote(typeof body.error === 'string' ? body.error : 'The steward act was not stored.');
  }

  async function saveHandover(fields: HandoverFields) {
    setSavingHandover(true);
    setHandoverNote('Checking steward access.');
    try {
      const res = await fetch('/api/landing-stone/workspace', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ action: 'save_handover', ...fields }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.stored !== true) {
        setHandoverNote(typeof body.error === 'string' ? body.error : 'The handover was not saved.');
        return;
      }
      setHandoverNote('Handover saved.');
      await load(token);
    } catch {
      setHandoverNote('The handover was not saved.');
    } finally {
      setSavingHandover(false);
    }
  }

  const steps = deck?.corridor?.length ? deck.corridor : FALLBACK_STEPS;
  const landing = deck?.landing;
  const seats = deck?.seats || [];
  const witness = deck?.witness;
  const steward = deck?.steward === true;

  return (
    <main className="mx-auto min-h-screen max-w-lg bg-[#161310] px-4 py-6 text-[#f2e2c4]">
      <p className="font-mono text-xs tracking-[0.16em] text-[#C9943A]">#LANDINGSTONE · OPERATION RED ROBIN</p>
      <h1 className="mt-2 text-3xl text-white">Shared workspace</h1>
      <p className="mt-2 text-lg">{deck?.location || 'Grand Junction, CO'}</p>
      <p className="mt-2 text-lg">The lights inform. The steward decides.</p>
      <p className="mt-2 text-lg" role="status">{note}</p>

      <nav className="mt-4 grid gap-2" aria-label="Workspace rooms">
        <a className={TAP} href="https://os.swaggconsulting.com/canon">81 Canon · $0.00 · no sign-in</a>
        <a className={TAP} href="/signal-ark">Signal Ark</a>
        <a className={TAP} href="/landing-stone">Landing Stone</a>
        <a className={TAP} href="/landing-stone/cockpit">Steward cockpit</a>
        <a className={TAP} href="/steward">Steward report</a>
      </nav>

      <section className="mt-6 border border-[#C9943A]/50 p-4" aria-label="Linear corridor">
        <h2 className="text-lg text-[#C9943A]">81st fold corridor</h2>
        <ol className="mt-3 grid gap-2">
          {steps.map((step, index) => (
            <li
              key={step.id}
              className="min-h-12 border border-[#C9943A]/40 px-3 py-2"
              aria-current={step.id === 'landing-stone' ? 'step' : undefined}
            >
              <p className="font-mono text-xs tracking-widest text-[#C9943A]">{String(index + 1).padStart(2, '0')}</p>
              {step.href ? (
                <a className="inline-flex min-h-12 items-center text-lg text-[#f2e2c4] underline" href={step.href}>{step.name}</a>
              ) : (
                <p className="text-lg text-white">{step.name}</p>
              )}
              <p className="font-mono text-sm">{step.mark}</p>
              {step.reason ? <p className="text-sm">{step.reason}</p> : null}
            </li>
          ))}
        </ol>
        <p className="mt-3 text-sm">Steward Review is the only step where anything is decided.</p>
      </section>

      <section className="mt-6 border border-[#C9943A]/50 p-4" aria-label="Shared Landing Stone state">
        <h2 className="text-lg text-[#C9943A]">Shared Landing Stone state</h2>
        <p className="mt-2 font-mono text-2xl text-white">{landing?.mark || 'SAMPLE · PENDING'}</p>
        <p className="mt-1 text-lg">{landing?.reason || 'Waiting for the ruling log.'}</p>
        <p className="mt-2 text-lg">Consensus {landing?.consensus || 'PENDING'}</p>
        <p className="mt-1 text-sm">{landing?.consensusNote || 'Sign-in does not activate the Landing Stone or mark consensus.'}</p>
        <p className="mt-2 font-mono text-sm">Source {landing?.source || 'SAMPLE'}</p>
      </section>

      <section className="mt-6 border border-[#C9943A]/50 p-4" aria-label="AI seats">
        <h2 className="text-lg text-[#C9943A]">Four AI seats</h2>
        <p className="mt-2 text-sm">Provider tags come from the live slot list. Vacant seats stay vacant. No vote is invented.</p>
        <ul className="mt-3 grid gap-2">
          {(seats.length ? seats : [1, 2, 3, 4].map((n) => ({
            seat: String(n).padStart(2, '0'),
            filled: false,
            provider: null,
            status: 'SAMPLE · PENDING',
            source: 'SAMPLE',
            vote: 'no vote recorded',
          }))).map((seat) => (
            <li key={seat.seat} className="min-h-12 border border-[#C9943A]/40 px-3 py-2">
              <p className="font-mono text-xs tracking-widest text-[#C9943A]">Seat {seat.seat} · {seat.source}</p>
              <p className="text-lg text-white">{seat.filled && seat.provider ? seat.provider : 'vacant'}</p>
              <p className="text-sm">{seat.status}</p>
              <p className="text-sm">{seat.vote}</p>
            </li>
          ))}
        </ul>
        {(deck?.availableTags || []).length > 0 && (
          <div className="mt-3">
            <p className="text-sm">Available provider tags, not seated:</p>
            <ul className="mt-1 space-y-1 text-sm">
              {deck?.availableTags?.map((tag) => (
                <li key={tag.id}>{tag.name}{tag.enabled ? '' : ' · disabled'}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <HandoverBrief
        handover={deck?.handover || null}
        steward={steward}
        saving={savingHandover}
        note={handoverNote}
        onSave={saveHandover}
      />

      <section className="mt-6 border border-[#C9943A]/50 p-4" aria-label="Witness Log">
        <h2 className="text-lg text-[#C9943A]">Witness Log</h2>
        <p className="mt-2 font-mono text-xl text-white">{witness?.mark || 'PENDING'}</p>
        <p className="mt-1 text-lg">{witness?.reason || 'no ruling records yet'}</p>
        <p className="mt-1 font-mono text-sm">Source {witness?.source || 'SAMPLE'}</p>
        {(witness?.entries || []).length === 0 ? (
          <p className="mt-3 text-lg">PENDING. The log is empty. Nothing is activated from this page.</p>
        ) : (
          <ul className="mt-3 space-y-2 font-mono text-xs break-all">
            {witness?.entries?.map((entry, index) => (
              <li key={`${entry.record || 'row'}-${index}`} className="border border-[#C9943A]/30 p-2">
                <p>seq {entry.sequence ?? 'none'}</p>
                <p>record {entry.record || 'not available'}</p>
                <p>previous {entry.previous || 'none'}</p>
                <p>ruling {entry.ruling || 'not available'}</p>
                <p>created {entry.created || 'not available'}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6 border border-[#C9943A]/50 p-4" aria-label="Steward Review">
        <h2 className="text-lg text-[#C9943A]">Steward Review</h2>
        <p className="mt-2 text-lg">AI prepares. Steward ABSCS81 decides.</p>
        {!steward && <p className="mt-2 text-lg">Steward only. LinkedIn sign-in alone does not open this panel.</p>}
        {steward && deck?.panel && (
          <>
            <p className="mt-2 text-lg">{deck.panel.note}</p>
            <div className="mt-3 grid gap-2">
              {(['review', 'hold', 'stand_down'] as const).map((act) => (
                <button
                  key={act}
                  type="button"
                  onClick={() => stewardAct(act)}
                  className="min-h-12 w-full rounded border border-[#C9943A]/70 px-4 text-left text-lg uppercase tracking-wide"
                >
                  {act === 'stand_down' ? 'Stand Down' : act === 'hold' ? 'Hold' : 'Review'}
                </button>
              ))}
            </div>
            <p className="mt-3 text-sm">NO ACTIVE VETO is not a decision. This panel does not write to the database or the chain.</p>
          </>
        )}
      </section>
    </main>
  );
}
