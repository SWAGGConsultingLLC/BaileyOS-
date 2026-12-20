'use client';

import React, { useMemo, useState } from 'react';
import {
  appendDictationTranscript,
  applyFlagSuggestion,
  inspectTypedText,
  reviewStatus,
  TYPE_CHECK_DICTIONARY,
  type TypeCheckFlag,
} from '@/lib/landing-stone/typeCheck';
import { QuarantineLane } from '@/components/landing-stone/QuarantineLane';

const TAP = 'inline-flex min-h-14 items-center justify-center rounded border px-4 text-lg';
const NAV = `${TAP} w-full border-[#9ad7ff]/40 text-[#9ad7ff]`;
const GOLD = `${TAP} w-full border-[#C9943A]/70 text-[#f2e2c4]`;

type SpeechRec = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

function speechEngine(): (new () => SpeechRec) | null {
  if (typeof window === 'undefined') return null;
  const host = window as Window & {
    SpeechRecognition?: new () => SpeechRec;
    webkitSpeechRecognition?: new () => SpeechRec;
  };
  return host.SpeechRecognition || host.webkitSpeechRecognition || null;
}

function HighlightedText({ text, flags, keptIds }: { text: string; flags: TypeCheckFlag[]; keptIds: Set<string> }) {
  if (!text) return <p className="text-lg text-[#d9c7a4]">Nothing to review yet.</p>;
  const marks = flags
    .filter((flag) => !keptIds.has(flag.id))
    .flatMap((flag) => [{ start: flag.start, end: flag.end }])
    .sort((a, b) => a.start - b.start);
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  marks.forEach((mark, index) => {
    const start = Math.max(cursor, mark.start);
    const end = Math.max(start, mark.end);
    if (start > cursor) parts.push(<span key={`t-${index}`}>{text.slice(cursor, start)}</span>);
    if (end > start) {
      parts.push(
        <mark key={`m-${index}`} className="rounded bg-[#C9943A]/35 px-0.5 text-white">
          {text.slice(start, end)}
        </mark>,
      );
    }
    cursor = Math.max(cursor, end);
  });
  if (cursor < text.length) parts.push(<span key="tail">{text.slice(cursor)}</span>);
  return <p className="whitespace-pre-wrap break-words text-lg leading-8 text-white">{parts}</p>;
}

export default function TypeCheckPage() {
  const [text, setText] = useState('');
  const [keptIds, setKeptIds] = useState<string[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [listenNote, setListenNote] = useState('Paste text, type it, or dictate if this browser allows it.');
  const [listening, setListening] = useState(false);

  const report = useMemo(() => inspectTypedText(text), [text]);
  const kept = useMemo(() => new Set(keptIds), [keptIds]);
  const status = reviewStatus({ text, flags: report.flags, keptIds, confirmed });
  const openFlags = report.flags.filter((flag) => !kept.has(flag.id));

  function replaceText(next: string) {
    setText(next);
    setKeptIds([]);
    setConfirmed(false);
    setCopied(false);
  }

  function keepFlag(flag: TypeCheckFlag) {
    setKeptIds((current) => (current.includes(flag.id) ? current : [...current, flag.id]));
    setConfirmed(false);
    setCopied(false);
  }

  function applySuggestion(flag: TypeCheckFlag, suggestion: string) {
    replaceText(applyFlagSuggestion(text, flag, suggestion));
  }

  function confirmText() {
    if (status !== 'READY TO CONFIRM') return;
    setConfirmed(true);
    setCopied(false);
  }

  async function copyConfirmed() {
    if (status !== 'CONFIRMED BY HUMAN') return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setListenNote('Copy did not work in this browser. Select the confirmed text and copy it yourself.');
    }
  }

  function dictate() {
    const Engine = speechEngine();
    if (!Engine) {
      setListenNote('Dictation is not available in this browser. Paste or type the text instead.');
      return;
    }
    const recognition = new Engine();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';
    recognition.onresult = (event) => {
      const piece = event.results[0]?.[0]?.transcript || '';
      if (piece) {
        setText((current) => appendDictationTranscript(current, piece));
        setKeptIds([]);
        setConfirmed(false);
        setCopied(false);
      }
      setListenNote('Dictation added to the current text. Review every flag before you confirm.');
    };
    recognition.onerror = () => {
      setListening(false);
      setListenNote('Dictation stopped. Paste or type the text instead.');
    };
    recognition.onend = () => setListening(false);
    setListening(true);
    setListenNote('Listening. Speak the text you want checked.');
    recognition.start();
  }

  return (
    <main className="mx-auto min-h-screen max-w-lg bg-[#05080f] px-4 py-6 text-[#f2e2c4]">
      <p className="font-mono text-xs tracking-[0.16em] text-[#C9943A]">LANDING STONE · TYPE CHECK</p>
      <h1 className="mt-2 text-3xl text-white">Review the text first</h1>
      <p className="mt-3 text-lg text-white">This page checks dictated or pasted text before a person sends it to an AI, code, or a command.</p>
      <p className="mt-2 text-lg">It never rewrites in silence. You review, fix or keep each flag, then confirm.</p>

      <nav className="mt-4 grid gap-2" aria-label="Landing Stone pages">
        <a className={NAV} href="/landing-stone/cockpit">Cockpit</a>
        <a className={NAV} href="/landing-stone/prototype">Prototype</a>
        <a className={NAV} href="/landing-stone">Landing Stone</a>
        <a className={NAV} href="/data-nest">Data Nest</a>
      </nav>

      <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Input">
        <p className="font-mono text-sm tracking-widest text-[#C9943A]" role="status">{status}</p>
        <label className="mt-3 block text-lg" htmlFor="type-check-input">Text to check</label>
        <textarea
          id="type-check-input"
          value={text}
          onChange={(event) => replaceText(event.target.value)}
          rows={8}
          className="mt-2 min-h-40 w-full rounded border border-[#C9943A]/50 bg-transparent p-3 text-lg text-white"
          placeholder="Paste or type the dictated text here."
        />
        <div className="mt-3 grid gap-2">
          <button type="button" className={GOLD} onClick={dictate} disabled={listening}>
            {listening ? 'Listening…' : 'Dictate'}
          </button>
          <button type="button" className={GOLD} onClick={() => replaceText('')}>Clear</button>
        </div>
        <p className="mt-2 text-base">{listenNote}</p>
        <p className="mt-1 text-base">You can keep typing while listening. Dictation appends to the text that is in the field.</p>
      </section>

      <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Flagged text">
        <h2 className="text-lg text-[#C9943A]">Flagged spans</h2>
        <div className="mt-3 rounded border border-[#C9943A]/30 p-3">
          <HighlightedText text={text} flags={report.flags} keptIds={kept} />
        </div>
        {openFlags.length === 0 && text.trim() ? (
          <p className="mt-3 text-lg">No open flags. Read the text, then confirm it yourself.</p>
        ) : null}
        <ul className="mt-4 grid gap-4">
          {report.flags.map((flag) => {
            const keptFlag = kept.has(flag.id);
            return (
              <li key={flag.id} className="rounded border border-[#C9943A]/40 p-3">
                <p className="font-mono text-xs tracking-widest text-[#C9943A]">{flag.kind.replace('-', ' ').toUpperCase()}</p>
                <p className="mt-1 text-lg text-white">“{flag.span}”</p>
                <p className="mt-1 text-base">{flag.reason}</p>
                {keptFlag ? <p className="mt-2 text-base">Kept as-is by a person.</p> : null}
                {!keptFlag && (
                  <div className="mt-3 grid gap-2">
                    {flag.suggestions.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        className={`${TAP} w-full border-[#C9943A] bg-[#C9943A] text-lg font-semibold text-black`}
                        onClick={() => applySuggestion(flag, suggestion)}
                      >
                        Use “{suggestion}”
                      </button>
                    ))}
                    <button type="button" className={GOLD} onClick={() => keepFlag(flag)}>Keep as-is</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Human confirmation">
        <h2 className="text-lg text-[#C9943A]">Human confirmation</h2>
        <p className="mt-2 text-lg">Confirm only after you have read the text. Confirmation is a person’s decision, not a machine verdict.</p>
        <button
          type="button"
          className={`${TAP} mt-3 w-full ${status === 'READY TO CONFIRM' ? 'border-[#C9943A] bg-[#C9943A] font-semibold text-black' : 'border-[#C9943A]/40 text-[#f2e2c4] opacity-50'}`}
          onClick={confirmText}
          disabled={status !== 'READY TO CONFIRM'}
        >
          Confirm text
        </button>
        {status === 'CONFIRMED BY HUMAN' ? (
          <div className="mt-4 grid gap-2">
            <p className="font-mono text-sm tracking-widest text-[#C9943A]">CONFIRMED BY HUMAN</p>
            <pre className="whitespace-pre-wrap break-words rounded border border-[#C9943A]/40 p-3 text-lg text-white">{text}</pre>
            <button type="button" className={`${TAP} w-full border-[#C9943A] bg-white font-semibold text-black`} onClick={() => void copyConfirmed()}>
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        ) : null}
      </section>

      <QuarantineLane />

      <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Project dictionary">
        <h2 className="text-lg text-[#C9943A]">Project dictionary</h2>
        <p className="mt-2 text-base">These terms and known mishearings are the only dictionary this checker uses.</p>
        <ul className="mt-3 grid gap-3">
          {TYPE_CHECK_DICTIONARY.map((entry) => (
            <li key={entry.term} className="border-b border-[#C9943A]/20 pb-2">
              <p className="text-lg text-white">{entry.term}</p>
              <p className="text-sm">Also looks for: {entry.aliases.join(', ')}</p>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
