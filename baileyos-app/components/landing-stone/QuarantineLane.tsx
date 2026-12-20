'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ISOLATION_SOURCES,
  ISOLATION_STEWARD,
  appendDecisionRecord,
  clearDecisionLog,
  dropQuarantine,
  inspectQuarantineInput,
  pendingInspection,
  promoteQuarantine,
  readDecisionLog,
  type AdvisorPacket,
  type IsolationDecisionRecord,
  type IsolationInspection,
  type IsolationSourceId,
} from '@/lib/landing-stone/isolation';
import { ISOLATION_SPEC_SECTIONS, ISOLATION_SPEC_TITLE } from '@/lib/landing-stone/isolationSpec';

const TAP = 'inline-flex min-h-14 items-center justify-center rounded border px-4 text-lg';
const GOLD = `${TAP} w-full border-[#C9943A]/70 text-[#f2e2c4]`;

function storage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function QuarantineLane() {
  const [source, setSource] = useState<IsolationSourceId>('random-external');
  const [text, setText] = useState('');
  const [inspection, setInspection] = useState<IsolationInspection>(pendingInspection());
  const [inspected, setInspected] = useState(false);
  const [wrapAsQuoted, setWrapAsQuoted] = useState(false);
  const [packet, setPacket] = useState<AdvisorPacket | null>(null);
  const [note, setNote] = useState('Paste random, advisor, or dictated text. Inspect stays on this device.');
  const [log, setLog] = useState<IsolationDecisionRecord[]>([]);
  const [copied, setCopied] = useState(false);

  const labels = inspected ? inspection.labels : ['PENDING'];
  const hardPresent = inspected && inspection.hardFlags.length > 0;

  const logLines = useMemo(
    () => log.map((record) => `${record.sequence_number} · ${record.action} · ${record.recorded_at} · ${record.record_sha256.slice(0, 12)}`),
    [log],
  );

  useEffect(() => {
    void readDecisionLog(storage(), Date.now()).then(setLog);
  }, []);

  function replaceText(next: string) {
    setText(next);
    setInspected(false);
    setInspection(pendingInspection());
    setWrapAsQuoted(false);
    setPacket(null);
    setCopied(false);
  }

  async function inspectNow() {
    const next = inspectQuarantineInput({ source, text });
    setInspection(next);
    setInspected(true);
    setPacket(null);
    setCopied(false);
    const now = Date.now();
    const afterQuarantine = await appendDecisionRecord(storage(), {
      now,
      action: 'QUARANTINED',
      inspection: next,
    });
    const afterHold = await appendDecisionRecord(storage(), {
      now: now + 1,
      action: 'HOLD',
      inspection: next,
    });
    setLog(afterHold.length ? afterHold : afterQuarantine);
    setNote('Input is QUARANTINED. Default posture is fail-closed HOLD. Steward ABSCS81 decides.');
  }

  async function promoteNow() {
    if (!inspected) {
      setNote('Inspect the quarantined text before Promote.');
      return;
    }
    const result = await promoteQuarantine({
      inspection,
      wrapAsQuoted,
      now: Date.now(),
      storage: storage(),
    });
    setLog(result.log);
    if (!result.ok) {
      setPacket(null);
      setNote(result.reason);
      return;
    }
    setPacket(result.packet);
    setNote('Advisor Packet is ready to copy. It is read-only and was not sent.');
  }

  async function dropNow() {
    if (!inspected) {
      setNote('Inspect the quarantined text before Drop.');
      return;
    }
    const result = await dropQuarantine({
      inspection,
      now: Date.now(),
      storage: storage(),
    });
    setLog(result.log);
    replaceText('');
    setNote('Input DROPPED. A tamper-evident decision record was appended on this device.');
  }

  async function copyPacket() {
    if (!packet) return;
    try {
      await navigator.clipboard.writeText(packet.body);
      setCopied(true);
    } catch {
      setNote('Copy did not work in this browser. Select the Advisor Packet and copy it yourself.');
    }
  }

  function clearLog() {
    clearDecisionLog(storage());
    setLog([]);
    setNote('Local quarantine log cleared on this device.');
  }

  return (
    <section className="mt-6 border-t border-[#C9943A]/40 pt-4" aria-label="Quarantine Lane AG-ISOLATION-001">
      <p className="font-mono text-xs tracking-[0.16em] text-[#C9943A]">AG-ISOLATION-001</p>
      <h2 className="mt-2 text-2xl text-white">Quarantine Lane</h2>
      <p className="mt-2 text-lg">Random, external, voice, and advisor text enters an isolated plain-text buffer. Nothing here runs as HTML, a tool, or a write.</p>
      <p className="mt-2 text-lg">Steward {ISOLATION_STEWARD} decides. Default posture is fail-closed HOLD.</p>

      <p className="mt-3 font-mono text-sm tracking-widest text-[#C9943A]" role="status">
        {labels.join(' · ')}
      </p>

      <label className="mt-3 block text-lg" htmlFor="quarantine-source">Source</label>
      <select
        id="quarantine-source"
        value={source}
        onChange={(event) => {
          setSource(event.target.value as IsolationSourceId);
          setInspected(false);
          setInspection(pendingInspection());
          setPacket(null);
        }}
        className="mt-2 min-h-14 w-full rounded border border-[#C9943A]/50 bg-[#05080f] p-3 text-lg text-white"
      >
        {ISOLATION_SOURCES.map((item) => (
          <option key={item.id} value={item.id}>{item.label}</option>
        ))}
      </select>

      <label className="mt-3 block text-lg" htmlFor="quarantine-input">Quarantine plain-text buffer</label>
      <textarea
        id="quarantine-input"
        value={text}
        onChange={(event) => replaceText(event.target.value)}
        rows={6}
        className="mt-2 min-h-32 w-full rounded border border-[#C9943A]/50 bg-transparent p-3 text-lg text-white"
        placeholder="Paste the isolated text here. It stays plain text."
      />

      <button type="button" className={`${TAP} mt-3 w-full border-[#C9943A] bg-[#C9943A] text-lg font-semibold text-black`} onClick={() => void inspectNow()}>
        Quarantine & Inspect
      </button>

      {inspected ? (
        <div className="mt-4 grid gap-3">
          <h3 className="text-lg text-[#C9943A]">Inspection readout</h3>
          {inspection.findings.length === 0 ? (
            <p className="text-lg">No findings on this pass. HOLD still applies until Steward {ISOLATION_STEWARD} Promotes or Drops.</p>
          ) : (
            <ul className="grid gap-3">
              {inspection.findings.map((finding) => (
                <li key={finding.id} className="rounded border border-[#C9943A]/40 p-3">
                  <p className="font-mono text-xs tracking-widest text-[#C9943A]">
                    {finding.hard ? 'HARD FLAG' : 'FINDING'} · {finding.kind.replace(/-/g, ' ').toUpperCase()}
                  </p>
                  <p className="mt-1 text-base">{finding.detail}</p>
                  {finding.span ? <p className="mt-1 text-base text-white">“{finding.span}”</p> : null}
                </li>
              ))}
            </ul>
          )}
          <div>
            <p className="text-lg text-[#C9943A]">Sanitized plain-text preview</p>
            <pre className="mt-2 whitespace-pre-wrap break-words rounded border border-[#C9943A]/40 p-3 text-lg text-white">
              {inspection.preview || 'Empty after sanitization.'}
            </pre>
          </div>
        </div>
      ) : null}

      <div className="mt-4 grid gap-2">
        <h3 className="text-lg text-[#C9943A]">Steward {ISOLATION_STEWARD} actions</h3>
        {hardPresent ? (
          <label className="flex min-h-14 items-center gap-3 text-lg">
            <input
              type="checkbox"
              className="h-6 w-6"
              checked={wrapAsQuoted}
              onChange={(event) => setWrapAsQuoted(event.target.checked)}
            />
            Wrap as quoted untrusted data only
          </label>
        ) : null}
        <button type="button" className={GOLD} onClick={() => void promoteNow()}>
          Promote to Advisor Packet
        </button>
        <button type="button" className={GOLD} onClick={() => void dropNow()}>
          Drop
        </button>
      </div>

      {packet ? (
        <div className="mt-4 grid gap-2">
          <p className="font-mono text-sm tracking-widest text-[#C9943A]">ADVISOR PACKET · READ-ONLY</p>
          <pre className="whitespace-pre-wrap break-words rounded border border-[#C9943A]/40 p-3 text-base text-white">{packet.body}</pre>
          <button type="button" className={`${TAP} w-full border-[#C9943A] bg-white font-semibold text-black`} onClick={() => void copyPacket()}>
            {copied ? 'Copied' : 'Copy Advisor Packet'}
          </button>
        </div>
      ) : null}

      <p className="mt-3 text-base">{note}</p>

      <div className="mt-4">
        <h3 className="text-lg text-[#C9943A]">Local Quarantine Log (28-day retention cap)</h3>
        <p className="mt-2 text-base">Records stay on this device. Expired rows prune on read and write. The log stores hashes, not the payload.</p>
        {logLines.length === 0 ? (
          <p className="mt-2 text-base">No local decision records.</p>
        ) : (
          <ul className="mt-2 grid gap-2">
            {logLines.map((line) => (
              <li key={line} className="break-all font-mono text-xs text-[#f2e2c4]">{line}</li>
            ))}
          </ul>
        )}
        <button type="button" className={`${GOLD} mt-3`} onClick={clearLog}>Clear Local Log</button>
      </div>

      <details className="mt-4 rounded border border-[#C9943A]/40 p-3">
        <summary className="min-h-14 cursor-pointer text-lg text-[#C9943A]">AG-ISOLATION-001 Spec</summary>
        <p className="mt-2 text-base">{ISOLATION_SPEC_TITLE}</p>
        {ISOLATION_SPEC_SECTIONS.map((section) => (
          <div key={section.heading} className="mt-3">
            <p className="text-lg text-white">{section.heading}</p>
            {section.body.map((line) => (
              <p key={line} className="mt-1 text-base">{line}</p>
            ))}
          </div>
        ))}
      </details>
    </section>
  );
}
