'use client';

import React, { useEffect, useState } from 'react';
import {
  assembleHandoverCopy,
  copiedNotice,
  type HandoverFields,
  type HandoverSeat,
  type HandoverView,
} from '@/lib/landing-stone/handover';

const TAP = 'inline-flex min-h-12 w-full items-center rounded border border-[#C9943A]/70 px-4 text-left text-lg text-[#f2e2c4]';
const FIELD = 'mt-1 w-full rounded border border-[#C9943A]/50 bg-[#161310] px-3 py-3 text-lg text-[#f2e2c4]';

const COPY_SEATS: { seat: HandoverSeat; label: string }[] = [
  { seat: 'full', label: 'Copy Full Handover' },
  { seat: 'gemini', label: 'Copy for Gemini' },
  { seat: 'kimi', label: 'Copy for Kimi' },
  { seat: 'grok', label: 'Copy for Grok' },
];

export function HandoverBrief(props: {
  handover: HandoverView | null;
  steward: boolean;
  saving: boolean;
  note: string;
  onSave: (fields: HandoverFields) => void;
}) {
  const handover = props.handover;
  const [copied, setCopied] = useState('');
  const [draft, setDraft] = useState<HandoverFields>({
    title: '',
    lockedState: '',
    openDecisions: '',
    nextAction: '',
  });

  useEffect(() => {
    setDraft({
      title: handover?.title || '',
      lockedState: handover?.lockedState || '',
      openDecisions: handover?.openDecisions || '',
      nextAction: handover?.nextAction || '',
    });
  }, [handover?.title, handover?.lockedState, handover?.openDecisions, handover?.nextAction]);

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
    <section className="mt-6 border border-[#C9943A]/50 p-4" aria-label="Shared Handover Brief">
      <h2 className="text-lg text-[#C9943A]">Shared Handover Brief</h2>
      <p className="mt-2 font-mono text-2xl text-white">{handover?.status || 'PENDING'}</p>
      <p className="mt-1 text-lg">{handover?.reason || 'No handover is stored yet.'}</p>
      {handover?.stored ? (
        <>
          <p className="mt-3 text-lg text-white">{handover.title}</p>
          <p className="mt-2 text-sm">Locked state: {handover.lockedState}</p>
          <p className="mt-1 text-sm">Open decisions: {handover.openDecisions}</p>
          <p className="mt-1 text-sm">Next single action: {handover.nextAction}</p>
          <p className="mt-2 font-mono text-sm">
            Updated {handover.updatedMountain} / {handover.updatedAt}
          </p>
          <p className="mt-1 font-mono text-sm">Version {handover.version}</p>
        </>
      ) : (
        <p className="mt-3 text-lg">PENDING. Nothing is filled in from sample text.</p>
      )}
      <p className="mt-2 text-sm">{handover?.retention}</p>

      <div className="mt-4 grid gap-2" aria-label="Copy handover for AI seats">
        {COPY_SEATS.map((item) => (
          <button key={item.seat} type="button" className={TAP} onClick={() => copySeat(item.seat)}>
            {item.label}
          </button>
        ))}
      </div>
      {copied ? <p className="mt-2 text-lg" role="status">{copied}</p> : null}

      {!props.steward && (
        <p className="mt-4 text-lg">Steward only. LinkedIn sign-in alone does not open the handover editor.</p>
      )}
      {props.steward && (
        <form
          className="mt-4 grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            props.onSave(draft);
          }}
        >
          <h3 className="text-lg text-[#C9943A]">Handover editor</h3>
          <p className="text-sm">Only the Steward grant for this exact account id can save. Email is not checked.</p>
          <label className="block">
            <span className="text-sm">Title</span>
            <input
              className={FIELD}
              maxLength={160}
              value={draft.title}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
            />
          </label>
          <label className="block">
            <span className="text-sm">Locked state summary</span>
            <textarea
              className={FIELD}
              rows={3}
              maxLength={800}
              value={draft.lockedState}
              onChange={(event) => setDraft({ ...draft, lockedState: event.target.value })}
            />
          </label>
          <label className="block">
            <span className="text-sm">Open decisions</span>
            <textarea
              className={FIELD}
              rows={3}
              maxLength={800}
              value={draft.openDecisions}
              onChange={(event) => setDraft({ ...draft, openDecisions: event.target.value })}
            />
          </label>
          <label className="block">
            <span className="text-sm">Next single action</span>
            <input
              className={FIELD}
              maxLength={240}
              value={draft.nextAction}
              onChange={(event) => setDraft({ ...draft, nextAction: event.target.value })}
            />
          </label>
          <button type="submit" className={TAP} disabled={props.saving}>
            {props.saving ? 'Saving handover' : 'Save Handover'}
          </button>
          {props.note ? <p className="text-lg" role="status">{props.note}</p> : null}
        </form>
      )}
    </section>
  );
}
