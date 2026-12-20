'use client';

import React from 'react';
import type { HexInspect } from '@/lib/ui-view/inspect';

export function HexInspector({
  readout,
  onClose,
  onAlign,
}: {
  readout: HexInspect;
  onClose: () => void;
  onAlign: () => void;
}) {
  return (
    <aside
      className="pointer-events-auto max-h-[32vh] overflow-y-auto rounded-2xl border border-[#C9943A]/50 bg-[#05080f]/95 p-3 text-[#f2e2c4] shadow-lg"
      aria-label="Hex signal readout"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-mono text-[10px] tracking-[0.16em] text-[#C9943A]">HEX READOUT</p>
          <p className="mt-1 break-all font-mono text-sm text-white">{readout.hex}</p>
        </div>
        <button type="button" className="min-h-11 rounded-full border border-[#C9943A]/60 px-3 text-sm" onClick={onClose}>
          Close
        </button>
      </div>
      <p className="mt-2 text-sm">Bearing {readout.bearingLabel}</p>
      <p className="text-sm">Distance {readout.distanceBand}</p>
      <p className="text-sm">{readout.count} in this quantized cell · {readout.kinds.join(', ') || 'live'}</p>
      <p className="text-sm">Updated {readout.freshness}</p>
      {readout.signals.length > 0 && (
        <ul className="mt-2 space-y-1 text-sm">
          {readout.signals.slice(0, 6).map((signal) => (
            <li key={signal.id}>
              {signal.title} · {signal.kind}
              {signal.sourceUrl && (
                <>
                  {' '}
                  <a className="text-[#9ad7ff] underline" href={signal.sourceUrl} target="_blank" rel="noreferrer">
                    {signal.sourceName || 'Open live source'}
                  </a>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {readout.signals.length === 0 && (
        <p className="mt-2 text-sm">No named live feed rows in this cell. Placement counts stay quantized.</p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="min-h-11 rounded-full bg-[#C9943A] px-3 text-sm font-semibold text-black" onClick={onAlign}>
          Align compass to this hex
        </button>
        {readout.sourceUrl && (
          <a className="inline-flex min-h-11 items-center rounded-full border border-[#C9943A]/60 px-3 text-sm" href={readout.sourceUrl} target="_blank" rel="noreferrer">
            Open live source
          </a>
        )}
      </div>
    </aside>
  );
}
