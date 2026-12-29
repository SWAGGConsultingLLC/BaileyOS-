'use client';

import React, { useEffect, useState } from 'react';
import type { HandoverFields, HandoverView } from '@/lib/landing-stone/handover';

const TAP = 'btn btn-primary min-h-12';

export function HandoverEditor(props: {
  handover: HandoverView | null;
  steward: boolean;
  saving: boolean;
  note: string;
  onSave: (fields: HandoverFields) => void;
}) {
  const handover = props.handover;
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

  if (!props.steward) {
    return (
      <p className="text">Steward only. LinkedIn sign-in alone does not open the handover editor.</p>
    );
  }

  return (
    <details className="inner">
      <summary>Edit the handover brief</summary>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          props.onSave(draft);
        }}
      >
        <p className="note">Only the Steward grant for this exact account id can save. Email is not checked.</p>
        <label>
          Title
          <input
            className="min-h-12"
            maxLength={160}
            value={draft.title}
            onChange={(event) => setDraft({ ...draft, title: event.target.value })}
          />
        </label>
        <label>
          Locked state summary
          <textarea
            rows={4}
            maxLength={800}
            value={draft.lockedState}
            onChange={(event) => setDraft({ ...draft, lockedState: event.target.value })}
          />
        </label>
        <label>
          Open decisions
          <textarea
            rows={4}
            maxLength={800}
            value={draft.openDecisions}
            onChange={(event) => setDraft({ ...draft, openDecisions: event.target.value })}
          />
        </label>
        <label>
          Next single action
          <input
            className="min-h-12"
            maxLength={240}
            value={draft.nextAction}
            onChange={(event) => setDraft({ ...draft, nextAction: event.target.value })}
          />
        </label>
        <div className="btn-row">
          <button type="submit" className={TAP} disabled={props.saving}>
            {props.saving ? 'Saving handover' : 'Save Handover'}
          </button>
        </div>
        {props.note ? <p className="note" role="status">{props.note}</p> : null}
      </form>
    </details>
  );
}
