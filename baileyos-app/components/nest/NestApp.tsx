'use client';

import { FormEvent, useEffect, useState } from 'react';
import type { NestSearchResult, ScoredCanonHit, ScoredSignal } from '@/lib/queen-ant/nest/types';

const PANEL = 'rounded-3xl border border-cyan-400/40 bg-[#07111f] p-4';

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
    <section className="mt-4 space-y-3">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-cyan-200">Shared telemetry</p>
        <h2 className="text-xl font-semibold text-white">What the nest can see</h2>
        <p className="mt-1 text-sm text-slate-300">
          Agreement counts distinct source labels. It does not prove independent observations.
          Queen Ant V3 stays WITHHELD pending D18.
        </p>
      </div>

      <form onSubmit={onSubmit} className={`${PANEL} grid gap-3`}>
        <label className="text-sm text-slate-200">
          Search
          <input
            value={q}
            onChange={(event) => setQ(event.target.value)}
            className="mt-1 min-h-12 w-full rounded-2xl border border-slate-700 bg-transparent px-3"
            placeholder="Place, term, or Canon word"
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-slate-200">
            Source
            <input
              value={source}
              onChange={(event) => setSource(event.target.value)}
              className="mt-1 min-h-12 w-full rounded-2xl border border-slate-700 bg-transparent px-3"
              placeholder="usgs, nws, canon_81"
            />
          </label>
          <label className="text-sm text-slate-200">
            Since
            <input
              value={since}
              onChange={(event) => setSince(event.target.value)}
              className="mt-1 min-h-12 w-full rounded-2xl border border-slate-700 bg-transparent px-3"
              placeholder="2026-12-01"
            />
          </label>
        </div>
        <button
          type="submit"
          className="min-h-12 rounded-full bg-cyan-300 px-4 font-semibold text-black"
          disabled={busy}
        >
          {busy ? 'Reading nest signals' : 'Search nest signals'}
        </button>
      </form>

      {error ? <p className="text-sm text-amber-100">{error}</p> : null}
      {data?.incomplete_sources?.length ? (
        <p className="text-sm text-amber-100">source unavailable in this read: {data.incomplete_sources.join(', ')}</p>
      ) : null}

      <div className="grid gap-3">
        <article className={PANEL}>
          <h3 className="text-lg font-semibold text-white">What is happening</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-300">
            {(data?.panels.happening ?? ['Reading the shared record.']).map((line) => <li key={line}>{line}</li>)}
          </ul>
        </article>
        <article className={PANEL}>
          <h3 className="text-lg font-semibold text-white">How sure we are</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-300">
            {(data?.panels.sure ?? ['Evidence weighting waits for the first read.']).map((line) => <li key={line}>{line}</li>)}
          </ul>
        </article>
        <article className={PANEL}>
          <h3 className="text-lg font-semibold text-white">What needs the Steward</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-300">
            {(data?.panels.steward ?? ['Steward-only rows stay hidden on the public read.']).map((line) => <li key={line}>{line}</li>)}
          </ul>
        </article>
      </div>

      <section className={PANEL}>
        <h3 className="text-lg font-semibold text-white">Matched signals</h3>
        <p className="mt-1 text-xs text-slate-400">{data?.agreement_formula}</p>
        <ul className="mt-3 space-y-2">
          {(data?.signals ?? []).map((row) => (
            <SignalRow key={row.ref} row={row} open={open === row.ref} onToggle={() => setOpen(open === row.ref ? null : row.ref)} />
          ))}
        </ul>
        {data && data.signals.length === 0 ? <p className="mt-3 text-sm text-slate-400">No signals matched this search.</p> : null}
      </section>

      <section className={PANEL}>
        <h3 className="text-lg font-semibold text-white">81 Canon verses</h3>
        <ul className="mt-3 space-y-2">
          {(data?.canon ?? []).map((hit) => (
            <CanonRow key={hit.ref} hit={hit} open={open === hit.ref} onToggle={() => setOpen(open === hit.ref ? null : hit.ref)} />
          ))}
        </ul>
        {!data?.query ? <p className="mt-3 text-sm text-slate-400">Search a word to read matching 81 Canon verses.</p> : null}
        {data && data.query && data.canon.length === 0 ? <p className="mt-3 text-sm text-slate-400">No Canon verses matched this search.</p> : null}
      </section>
    </section>
  );
}

function SignalRow({ row, open, onToggle }: { row: ScoredSignal; open: boolean; onToggle: () => void }) {
  return (
    <li className="rounded-2xl border border-slate-700 p-3">
      <button type="button" onClick={onToggle} className="flex w-full items-start justify-between gap-3 text-left">
        <span>
          <span className="text-cyan-200">{row.source}</span>
          <span className="text-slate-400"> · {row.kind}</span>
          <span className="mt-1 block text-sm text-slate-100">{row.summary}</span>
        </span>
        <span className="shrink-0 text-xs text-slate-400">evidence weighting {row.agreement}</span>
      </button>
      {open ? (
        <dl className="mt-2 grid gap-1 text-xs text-slate-400">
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
    <li className="rounded-2xl border border-slate-700 p-3">
      <button type="button" onClick={onToggle} className="flex w-full items-start justify-between gap-3 text-left">
        <span>
          <span className="text-cyan-200">{hit.bookName} {hit.chapter}:{hit.verse}</span>
          <span className="mt-1 block text-sm text-slate-100">{hit.text}</span>
        </span>
        <span className="shrink-0 text-xs text-slate-400">evidence weighting {hit.agreement}</span>
      </button>
      {open ? (
        <p className="mt-2 text-xs text-slate-400">Source {hit.source}. {hit.evidence_label}. Ref {hit.ref}.</p>
      ) : null}
    </li>
  );
}
