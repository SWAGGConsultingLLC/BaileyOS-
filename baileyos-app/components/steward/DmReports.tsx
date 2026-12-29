'use client';

import React, { useEffect, useState } from 'react';
import { suiteSupabase } from '@/lib/supabaseBrowser';

type Report = {
  id: number;
  reporterName: string;
  senderName: string;
  body: string;
  createdAt: string;
};

export function DmReports() {
  const [reports, setReports] = useState<Report[] | null>(null);
  const [note, setNote] = useState('Reading reported messages.');

  useEffect(() => {
    void (async () => {
      const client = suiteSupabase();
      if (!client) {
        setNote('Sign in required.');
        return;
      }
      const { data } = await client.auth.getSession();
      const token = data.session?.access_token;
      if (!token) {
        setNote('Sign in required.');
        return;
      }
      const res = await fetch('/api/steward/dm-reports', {
        headers: { authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const body = await res.json().catch(() => ({}));
      if (res.status === 403) {
        setNote('Steward only');
        setReports(null);
        return;
      }
      if (!res.ok || !Array.isArray(body.reports)) {
        setNote(res.status === 401 ? 'Sign in required.' : (typeof body.note === 'string' ? body.note : 'The reports could not be read.'));
        setReports([]);
        return;
      }
      setReports(body.reports);
      setNote(typeof body.note === 'string' ? body.note : '');
    })();
  }, []);

  return (
    <section className="mt-10" aria-labelledby="dm-reports-title">
      <h2 id="dm-reports-title" className="text-2xl font-bold">Reported messages</h2>
      <p className="mt-2 text-gray-300">A report shares only that one message. Other member messages stay private.</p>
      {note && <p className="mt-3 text-amber-100" role="status">{note}</p>}
      {reports && reports.length > 0 && (
        <ul className="mt-4 space-y-4">
          {reports.map(report => (
            <li key={report.id} className="rounded-2xl border border-gray-800 px-4 py-3">
              <p className="font-semibold text-white">{report.reporterName} reported a message from {report.senderName}.</p>
              <p className="mt-2 text-gray-200">{report.body}</p>
              <p className="mt-1 text-sm text-gray-400">{report.createdAt}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
