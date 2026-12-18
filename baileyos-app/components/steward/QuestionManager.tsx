'use client';

import React, { useEffect, useState } from 'react';
import {
  QUESTIONS_RETENTION,
  blankQuestion,
  type ManagedQuestion,
  type QuestionCatalogView,
  type QuestionDraft,
  type QuestionStatus,
} from '@/lib/brew/questions';

const FIELD = 'mt-1 w-full rounded-xl border border-gray-700 bg-black px-3 py-3 text-white';

function fromQuestion(question: ManagedQuestion): QuestionDraft {
  return {
    id: question.id,
    prompt: question.prompt,
    choiceA: question.choiceA,
    choiceB: question.choiceB,
    choiceC: question.choiceC,
    opensAt: question.opensAt,
    closesAt: question.closesAt,
    status: question.status,
  };
}

export function QuestionManager(props: {
  catalog: QuestionCatalogView | null;
  note: string;
  saving: boolean;
  onSave: (question: QuestionDraft, active: boolean) => void;
  onActivate: (id: string) => void;
}) {
  const { catalog, note, saving, onSave, onActivate } = props;
  const [selectedId, setSelectedId] = useState('001');
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<QuestionDraft>(blankQuestion());
  const [makeActive, setMakeActive] = useState(false);
  const [localNote, setLocalNote] = useState('');

  useEffect(() => {
    if (!catalog || creating) return;
    const current = catalog.questions.find(item => item.id === selectedId) ?? catalog.questions[0];
    if (!current) return;
    setSelectedId(current.id);
    setDraft(fromQuestion(current));
    setMakeActive(current.active);
  }, [catalog, creating, selectedId]);

  if (!catalog) return note ? <p className="mt-4 text-lg text-amber-100" role="alert">{note}</p> : null;
  const selected = catalog.questions.find(item => item.id === selectedId) ?? null;
  const archived = !creating && (selected?.archived === true || selected?.id === '001');
  const choicesLocked = archived || (!creating && selected !== null && selected.voteCount !== 0);
  const locked = !catalog.connected || archived;
  const shownNote = localNote || note;

  function choose(question: ManagedQuestion) {
    setCreating(false);
    setLocalNote('');
    setSelectedId(question.id);
    setDraft(fromQuestion(question));
    setMakeActive(question.active);
  }

  function save() {
    setLocalNote('');
    if (!catalog?.connected) return;
    if (makeActive && draft.status === 'draft') {
      setLocalNote('A draft cannot be the active question.');
      return;
    }
    onSave(draft, makeActive);
  }

  return (
    <section className="mt-10 border-t border-gray-800 pt-8" aria-labelledby="consensus-questions">
      <h2 id="consensus-questions" className="text-xl font-semibold text-white">Consensus questions</h2>
      <p className="mt-2 text-gray-300">Create a question, edit a draft, or choose which question is active on 360° Brewing. Question #001 stays archived.</p>
      {catalog.notice && <p className="mt-4 text-lg text-amber-100" role="status">{catalog.notice}</p>}
      {shownNote && <p className="mt-4 text-lg text-amber-100" role="alert">{shownNote}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        {catalog.questions.map(question => (
          <button key={question.id} type="button" onClick={() => choose(question)} className="inline-flex min-h-12 items-center rounded-full border border-gray-700 px-4 font-semibold text-white">
            #{question.id} {question.status}{question.active ? ', active' : ''}
          </button>
        ))}
        <button type="button" onClick={() => { setCreating(true); setLocalNote(''); setDraft(blankQuestion()); setMakeActive(false); }} className="inline-flex min-h-12 items-center rounded-full bg-white px-4 font-semibold text-black disabled:opacity-50" disabled={!catalog.connected}>
          New question
        </button>
      </div>
      {selected && !creating && (
        <p className="mt-4 text-gray-300">
          {selected.voteCount === null ? 'Verified votes could not be read.' : `Verified votes: ${selected.voteCount}`}
          {selected.archived ? ' Question #001 is archived. Its prompt, choices, and votes stay as recorded.' : ''}
          {choicesLocked && !selected.archived ? ' Choices stay fixed once a vote is recorded.' : ''}
        </p>
      )}
      <form className="mt-4 space-y-4" onSubmit={event => { event.preventDefault(); if (!archived) save(); }}>
        <label className="block">
          <span className="text-sm text-gray-300">Question ID</span>
          <input className={FIELD} value={draft.id} maxLength={3} disabled={!creating || !catalog.connected} onChange={event => setDraft({ ...draft, id: event.target.value })} />
        </label>
        <label className="block">
          <span className="text-sm text-gray-300">Question prompt</span>
          <textarea className={FIELD} rows={4} maxLength={800} value={draft.prompt} disabled={locked || choicesLocked} onChange={event => setDraft({ ...draft, prompt: event.target.value })} />
        </label>
        <label className="block">
          <span className="text-sm text-gray-300">Choice A</span>
          <input className={FIELD} maxLength={160} value={draft.choiceA} disabled={locked || choicesLocked} onChange={event => setDraft({ ...draft, choiceA: event.target.value })} />
        </label>
        <label className="block">
          <span className="text-sm text-gray-300">Choice B</span>
          <input className={FIELD} maxLength={160} value={draft.choiceB} disabled={locked || choicesLocked} onChange={event => setDraft({ ...draft, choiceB: event.target.value })} />
        </label>
        <label className="block">
          <span className="text-sm text-gray-300">Choice C</span>
          <input className={FIELD} maxLength={160} value={draft.choiceC} disabled={locked || choicesLocked} onChange={event => setDraft({ ...draft, choiceC: event.target.value })} />
        </label>
        <label className="block">
          <span className="text-sm text-gray-300">Opens (UTC)</span>
          <input className={FIELD} value={draft.opensAt ?? ''} placeholder="2026-12-20T18:00:00Z" disabled={locked} onChange={event => setDraft({ ...draft, opensAt: event.target.value || null })} />
        </label>
        <label className="block">
          <span className="text-sm text-gray-300">Closes (UTC)</span>
          <input className={FIELD} value={draft.closesAt ?? ''} placeholder="2026-12-27T18:00:00Z" disabled={locked} onChange={event => setDraft({ ...draft, closesAt: event.target.value || null })} />
        </label>
        <label className="block">
          <span className="text-sm text-gray-300">Status</span>
          <select className={FIELD} value={draft.status} disabled={locked} onChange={event => setDraft({ ...draft, status: event.target.value as QuestionStatus })}>
            <option value="draft">draft</option>
            <option value="open">open</option>
            <option value="closed">closed</option>
          </select>
        </label>
        {!archived && (
          <label className="flex min-h-12 items-center gap-3 text-gray-200">
            <input type="checkbox" checked={makeActive} disabled={!catalog.connected || draft.status === 'draft'} onChange={event => setMakeActive(event.target.checked)} />
            <span>Active on 360° Brewing</span>
          </label>
        )}
        {archived ? (
          <button type="button" className="inline-flex min-h-12 items-center rounded-full bg-white px-4 font-semibold text-black disabled:opacity-50" disabled={!catalog.connected || saving || selected?.active === true} onClick={() => selected && onActivate(selected.id)}>
            {selected?.active ? 'Question #001 is active on 360° Brewing' : 'Use Question #001 on 360° Brewing'}
          </button>
        ) : (
          <button type="submit" className="inline-flex min-h-12 items-center rounded-full bg-white px-4 font-semibold text-black disabled:opacity-50" disabled={!catalog.connected || saving}>
            {saving ? 'Saving' : 'Save question'}
          </button>
        )}
      </form>
      <p className="mt-4 text-sm text-gray-400">{catalog.retention || QUESTIONS_RETENTION}</p>
      <p className="mt-1 text-sm text-gray-400">Migration file: {catalog.migration}</p>
    </section>
  );
}
