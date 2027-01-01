'use client';

import { FormEvent, useEffect, useState } from 'react';
import type { NestSearchResult, ScoredCanonHit, ScoredSignal } from '@/lib/queen-ant/nest/types';

const PANEL = 'rounded-xl border border-[#C9943A]/35 bg-black/50 p-4';

export function NestApp() {
  const [q, setQ] = useState('');
  const [source, setSource] = useState('');
  const [since, setSince] = useState('');
  const [data, setData] = useState<NestSearchResult | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  async function load(nextQ = q, nextSource = source, nextSince = since) {
    setBusy(true);
    setError('');
    const params = new URLSearchParams();
    if (nextQ.trim()) params.set('q', nextQ.trim());
    if (nextSource.trim()) params.set('source', nextSource.trim());
    if (nextSince.trim()) params.set('since', nextSince.trim());
    try {
      const res = await fetch(`/api/nest/search?${params.toString()}`, { cache: 'no-store' });
      const body = await res.json() as NestSearchResult & { error?: string };
      if (!res.ok) {
        setError(body.error || 'Nest search could not be read.');
        return;
      }
      setData(body);
    } catch {
      setError('Nest search could not be read.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void load('', '', '');
    // First paint loads the plain summary with no query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void load();
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-6 px-4 py-8 text-gray-100">
      <header className="space-y-2">
        <p className="text-xs uppercase tracking-[0.2em] text-[#C9943A]">BaileyOS nest</p>
        <h1 className="text-3xl font-semibold text-[#C9943A]">Shared telemetry record</h1>
        <p className="max-w-3xl text-sm text-gray-300">
          One searchable record of telemetry BaileyOS already captures, plus the 81 Canon as one source.
          Agreement is evidence weighting. It is not a ruling. Queen Ant V3 stays WITHHELD pending D18.
        </p>
      </header>

      <form onSubmit={onSubmit} className={`${PANEL} grid gap-3 md:grid-cols-4`}>
        <label className="md:col-span-2 text-sm">
          Search
          <input
            value={q}
            onChange={(event) => setQ(event.target.value)}
            className="mt-1 w-full rounded border border-[#C9943A]/40 bg-[#05080f] px-3 py-2"
            placeholder="Place, term, or Canon word"
          />
        </label>
        <label className="text-sm">
          Source
          <input
            value={source}
            onChange={(event) => setSource(event.target.value)}
            className="mt-1 w-full rounded border border-[#C9943A]/40 bg-[#05080f] px-3 py-2"
            placeholder="usgs, nws, canon_81"
          />
        </label>
        <label className="text-sm">
          Since
          <input
            value={since}
            onChange={(event) => setSince(event.target.value)}
            className="mt-1 w-full rounded border border-[#C9943A]/40 bg-[#05080f] px-3 py-2"
            placeholder="2026-12-01"
          />
        </label>
        <button
          type="submit"
          className="min-h-11 rounded-full border border-[#C9943A] px-4 text-[#C9943A] md:col-span-4"
          disabled={busy}
        >
          {busy ? 'Reading nest signals' : 'Search nest signals'}
        </button>
      </form>

      {error ? <p className="text-sm text-rose-300">{error}</p> : null}

      <section className="grid gap-4 md:grid-cols-3">
        <article className={PANEL}>
          <h2 className="text-lg text-[#C9943A]">What is happening</h2>
          <ul className="mt-3 space-y-2 text-sm text-gray-300">
            {(data?.panels.happening ?? ['Reading the shared record.']).map((line) => <li key={line}>{line}</li>)}
          </ul>
        </article>
        <article className={PANEL}>
          <h2 className="text-lg text-[#C9943A]">How sure we are</h2>
          <ul className="mt-3 space-y-2 text-sm text-gray-300">
            {(data?.panels.sure ?? ['Evidence weighting waits for the first read.']).map((line) => <li key={line}>{line}</li>)}
          </ul>
        </article>
        <article className={PANEL}>
          <h2 className="text-lg text-[#C9943A]">What needs the Steward</h2>
          <ul className="mt-3 space-y-2 text-sm text-gray-300">
            {(data?.panels.steward ?? ['Steward-only rows stay hidden on the public read.']).map((line) => <li key={line}>{line}</li>)}
          </ul>
        </article>
      </section>

      <section className={PANEL}>
        <h2 className="text-lg text-[#C9943A]">Matched signals</h2>
        <p className="mt-1 text-xs text-gray-400">{data?.agreement_formula}</p>
        <ul className="mt-3 space-y-2">
          {(data?.signals ?? []).map((row) => (
            <SignalRow key={row.ref} row={row} open={open === row.ref} onToggle={() => setOpen(open === row.ref ? null : row.ref)} />
          ))}
        </ul>
        {data && data.signals.length === 0 ? <p className="mt-3 text-sm text-gray-400">No signals matched this search.</p> : null}
      </section>

      <section className={PANEL}>
        <h2 className="text-lg text-[#C9943A]">81 Canon verses</h2>
        <ul className="mt-3 space-y-2">
          {(data?.canon ?? []).map((hit) => (
            <CanonRow key={hit.ref} hit={hit} open={open === hit.ref} onToggle={() => setOpen(open === hit.ref ? null : hit.ref)} />
          ))}
        </ul>
        {!data?.query ? <p className="mt-3 text-sm text-gray-400">Search a word to read matching 81 Canon verses.</p> : null}
        {data && data.query && data.canon.length === 0 ? <p className="mt-3 text-sm text-gray-400">No Canon verses matched this search.</p> : null}
      </section>
    </main>
  );
}

function SignalRow({ row, open, onToggle }: { row: ScoredSignal; open: boolean; onToggle: () => void }) {
  return (
    <li className="rounded border border-white/10 p-3">
      <button type="button" onClick={onToggle} className="flex w-full items-start justify-between gap-3 text-left">
        <span>
          <span className="text-[#C9943A]">{row.source}</span>
          <span className="text-gray-400"> · {row.kind}</span>
          <span className="mt-1 block text-sm text-gray-200">{row.summary}</span>
        </span>
        <span className="shrink-0 text-xs text-gray-400">evidence weighting {row.agreement}</span>
      </button>
      {open ? (
        <dl className="mt-2 grid gap-1 text-xs text-gray-400">
          <div>When: {row.occurred_at}</div>
          <div>Privacy: {row.privacy_class}</div>
          <div>Region: {row.region_h3 ?? 'none'}</div>
          <div>Ref: {row.ref}</div>
          <div>{row.evidence_label}</div>
        </dl>
      ) : null}
    </li>
  );
}

function CanonRow({ hit, open, onToggle }: { hit: ScoredCanonHit; open: boolean; onToggle: () => void }) {
  return (
    <li className="rounded border border-white/10 p-3">
      <button type="button" onClick={onToggle} className="flex w-full items-start justify-between gap-3 text-left">
        <span>
          <span className="text-[#C9943A]">{hit.bookName} {hit.chapter}:{hit.verse}</span>
          <span className="mt-1 block text-sm text-gray-200">{hit.text}</span>
        </span>
        <span className="shrink-0 text-xs text-gray-400">evidence weighting {hit.agreement}</span>
      </button>
      {open ? (
        <p className="mt-2 text-xs text-gray-400">Source {hit.source}. {hit.evidence_label}. Ref {hit.ref}.</p>
      ) : null}
    </li>
  );
}
