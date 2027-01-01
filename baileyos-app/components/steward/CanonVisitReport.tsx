'use client';

import React, { useEffect, useState } from 'react';
import { suiteSupabase } from '@/lib/supabaseBrowser';

type DayRow = {
  day: string;
  canon_reader: number;
  canon_app: number;
  canon_download: number;
  total: number;
};

type CanonReport = {
  totals: { canon_reader: number; canon_app: number; canon_download: number };
  total: number;
  since: string;
  days: DayRow[];
  note: string;
};

function isReport(value: unknown): value is CanonReport {
  if (!value || typeof value !== 'object') return false;
  const row = value as CanonReport;
  return typeof row.total === 'number'
    && typeof row.since === 'string'
    && typeof row.note === 'string'
    && !!row.totals
    && typeof row.totals.canon_reader === 'number'
    && typeof row.totals.canon_app === 'number'
    && typeof row.totals.canon_download === 'number'
    && Array.isArray(row.days);
}

export function CanonVisitReport() {
  const [status, setStatus] = useState('READING');
  const [note, setNote] = useState('Reading the 81 Canon visit report.');
  const [report, setReport] = useState<CanonReport | null>(null);

  useEffect(() => {
    const client = suiteSupabase();
    if (!client) {
      setStatus('SIGN IN');
      setNote('Sign in required.');
      return;
    }
    client.auth.getSession().then(async ({ data }) => {
      const token = data.session?.access_token;
      if (!token) {
        setStatus('SIGN IN');
        setNote('Sign in required.');
        return;
      }
      const res = await fetch('/api/steward/canon-visits', {
        headers: { authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const body = await res.json().catch(() => ({}));
      if (res.status === 403) {
        setStatus('STEWARD ONLY');
        setNote('Steward only');
        setReport(null);
        return;
      }
      if (!res.ok || !isReport(body)) {
        setStatus('UNREAD');
        setNote(res.status === 401 ? 'Sign in required.' : 'The report could not be read.');
        return;
      }
      setReport(body);
      setStatus('READY');
      setNote('');
    }).catch(() => {
      setStatus('SIGN IN');
      setNote('Sign in required.');
    });
  }, []);

  return (
    <section className="mt-10 rounded border border-[#C9943A]/40 bg-[#05080f] p-4 text-[#f2e2c4]" aria-label="81 Canon visit report">
      <p className="font-mono text-xs tracking-[0.16em] text-[#C9943A]">81 CANON · VISIT REPORT</p>
      <h2 className="mt-2 text-2xl text-white">Page opens</h2>
      <p className="mt-2 font-mono text-sm tracking-widest text-[#C9943A]" role="status">{status}</p>
      {note ? <p className="mt-2 text-base" role="alert">{note}</p> : null}
      {report && (
        <div className="mt-4 space-y-4">
          <div className="rounded border border-[#C9943A]/30 p-3">
            <p className="font-mono text-xs tracking-widest text-[#C9943A]">ALL TIME</p>
            <p className="mt-1 text-lg text-white">Opened {report.total} times since {report.since}.</p>
            <ul className="mt-2 space-y-1 text-base">
              <li>Canon reader: {report.totals.canon_reader}</li>
              <li>Canon app: {report.totals.canon_app}</li>
              <li>Canon download: {report.totals.canon_download}</li>
            </ul>
          </div>
          <div className="rounded border border-[#C9943A]/30 p-3">
            <p className="font-mono text-xs tracking-widest text-[#C9943A]">LAST 28 DAYS BY DAY</p>
            <ul className="mt-2 space-y-1 text-base">
              {report.days.map(day => (
                <li key={day.day}>
                  {day.day}: {day.total} (reader {day.canon_reader}, app {day.canon_app}, download {day.canon_download})
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded border border-[#C9943A]/30 p-3">
            <p className="font-mono text-xs tracking-widest text-[#C9943A]">WHAT IS COUNTED</p>
            <p className="mt-2 text-base text-white">{report.note}</p>
          </div>
        </div>
      )}
    </section>
  );
}
