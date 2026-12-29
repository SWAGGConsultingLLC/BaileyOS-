'use client';

import React, { useState } from 'react';
import {
  assembleHandoverCopy,
  copiedNotice,
  type HandoverSeat,
  type HandoverView,
} from '@/lib/landing-stone/handover';

const TAP = 'btn min-h-12';

const COPY_SEATS: { seat: HandoverSeat; label: string }[] = [
  { seat: 'gemini', label: 'Copy for Gemini' },
  { seat: 'kimi', label: 'Copy for Kimi' },
  { seat: 'grok', label: 'Copy for Grok' },
];

export function HandoverBrief(props: {
  handover: HandoverView | null;
}) {
  const handover = props.handover;
  const [copied, setCopied] = useState('');

  async function copySeat(seat: HandoverSeat) {
    if (!handover) {
      setCopied('The handover is not ready to copy.');
      return;
    }
    const text = assembleHandoverCopy(handover, seat);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(copiedNotice(seat));
    } catch {
      setCopied('The handover could not be copied.');
    }
  }

  return (
    <section className="card" aria-label="Shared Handover Brief">
      <p className="kicker">Shared Handover Brief</p>
      <p className="brief-title">{handover?.title || 'Shared Handover Brief'}</p>
      <p className="meta">
        {handover?.status || 'PENDING'}. {handover?.reason || 'No handover is stored yet.'}
        {handover?.stored ? ` Version ${handover.version}. Updated ${handover.updatedMountain} / ${handover.updatedAt}.` : ''}
      </p>
      {handover?.stored ? (
        <>
          <p className="label">Locked state</p>
          <p className="text">{handover.lockedState}</p>
          <p className="label">Open decisions</p>
          <p className="text">{handover.openDecisions}</p>
          <p className="label">Next single action</p>
          <p className="text">{handover.nextAction}</p>
        </>
      ) : (
        <p className="text">PENDING. Nothing is filled in from sample text.</p>
      )}
      <p className="note">{handover?.retention}</p>

      <div className="btn-row" aria-label="Copy handover for AI seats">
        <button type="button" className={`${TAP} btn-primary`} onClick={() => copySeat('full')}>
          Copy Full Handover
        </button>
      </div>
      <details className="inner copy-more">
        <summary>Copy for one AI seat</summary>
        <div className="btn-row">
          {COPY_SEATS.map((item) => (
            <button key={item.seat} type="button" className={`${TAP} btn-secondary`} onClick={() => copySeat(item.seat)}>
              {item.label}
            </button>
          ))}
        </div>
      </details>
      {copied ? <p className="note" role="status">{copied}</p> : null}
    </section>
  );
}
