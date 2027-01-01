'use client';

import React, { useEffect, useState } from 'react';
import { QuestionManager } from '@/components/steward/QuestionManager';
import { SeatRequests } from '@/components/steward/SeatRequests';
import { DmReports } from '@/components/steward/DmReports';
import { CanonVisitReport } from '@/components/steward/CanonVisitReport';
import { suiteSupabase } from '@/lib/supabaseBrowser';
import type { PublicTally, VoteOption } from '@/lib/brew/question001';
import type { QuestionCatalogView, QuestionDraft } from '@/lib/brew/questions';

type Report = {
  members: number;
  recentSignIns: number;
  question: PublicTally & { prompt: string; votes: { at: string; option: VoteOption }[] };
};

function isCatalog(value: unknown): value is QuestionCatalogView {
  if (!value || typeof value !== 'object') return false;
  const row = value as QuestionCatalogView;
  return typeof row.connected === 'boolean' && typeof row.activeId === 'string' && Array.isArray(row.questions);
}

export default function StewardReport() {
  const [message, setMessage] = useState('Checking access.');
  const [report, setReport] = useState<Report | null>(null);
  const [catalog, setCatalog] = useState<QuestionCatalogView | null>(null);
  const [formNote, setFormNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const client = suiteSupabase();
    if (!client) {
      setMessage('Sign in required.');
      return;
    }
    client.auth.getSession().then(async ({ data }) => {
      const token = data.session?.access_token;
      if (!token) {
        setMessage('Sign in required.');
        return;
      }
      const res = await fetch('/api/steward/report', { headers: { authorization: `Bearer ${token}` } });
      const body = await res.json().catch(() => ({}));
      if (res.status === 403) {
        setMessage('Steward only');
        return;
      }
      if (!res.ok || typeof body.members !== 'number' || typeof body.recentSignIns !== 'number' || !body.question) {
        setMessage(res.status === 401 ? 'Sign in required.' : 'The report could not be read.');
        return;
      }
      setReport({ members: body.members, recentSignIns: body.recentSignIns, question: body.question });
      const questions = await fetch('/api/steward/questions', { headers: { authorization: `Bearer ${token}` }, cache: 'no-store' });
      const catalogBody = await questions.json().catch(() => ({}));
      if (questions.status === 403) {
        setReport(null);
        setCatalog(null);
        setMessage('Steward only');
        return;
      }
      if (!questions.ok || !isCatalog(catalogBody)) {
        setFormNote(questions.status === 401 ? 'Sign in required.' : 'The questions could not be read.');
      } else {
        setCatalog(catalogBody);
      }
      setMessage('');
    }).catch(() => setMessage('Sign in required.'));
  }, []);

  async function sendQuestion(body: unknown) {
    const client = suiteSupabase();
    if (!client) {
      setFormNote('Sign in required.');
      return;
    }
    setSaving(true);
    try {
      const { data } = await client.auth.getSession();
      const token = data.session?.access_token;
      if (!token) {
        setFormNote('Sign in required.');
        return;
      }
      const res = await fetch('/api/steward/questions', {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const payload = await res.json().catch(() => ({}));
      if (res.status === 403) {
        setMessage('Steward only');
        setReport(null);
        setCatalog(null);
        return;
      }
      if (!res.ok || !isCatalog(payload)) {
        setFormNote(typeof payload.error === 'string' ? payload.error : 'The question could not be saved.');
        return;
      }
      setCatalog(payload);
      setFormNote(payload.saved ? 'Saved.' : '');
    } catch {
      setFormNote('The question could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  function onSave(question: QuestionDraft, active: boolean) {
    void sendQuestion({ action: 'save', active, question });
  }

  function onActivate(id: string) {
    void sendQuestion({ action: 'activate', id });
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <p className="text-sm font-bold tracking-wide text-gray-400">360° BREWING</p>
      <h1 className="mt-2 text-3xl font-bold">Steward Consensus Report</h1>
      {message && <p className="mt-4 text-lg text-amber-100" role="alert">{message}</p>}
      {report && (
        <div className="mt-6 space-y-3 text-gray-200">
          <p>Verified members: {report.members}</p>
          <p>Verified sign-ins in the last 7 days: {report.recentSignIns}</p>
          <h2 className="pt-4 text-lg font-semibold text-white">Question #001</h2>
          <p>{report.question.prompt}</p>
          <p>Verified votes: {report.question.total}</p>
          <ul className="space-y-1">
            {report.question.options.map(item => (
              <li key={item.option}>{item.option}. {item.label}: {item.count} ({item.percent}%)</li>
            ))}
          </ul>
          <h3 className="pt-2 font-semibold text-white">Votes over time</h3>
          {report.question.votes.length === 0 ? <p>No votes yet.</p> : (
            <ul className="space-y-1">
              {report.question.votes.map(vote => <li key={`${vote.at}-${vote.option}`}>{vote.at} · {vote.option}</li>)}
            </ul>
          )}
        </div>
      )}
      {report && (
        <QuestionManager catalog={catalog} note={formNote} saving={saving} onSave={onSave} onActivate={onActivate} />
      )}
      {report && <SeatRequests />}
      {report && <DmReports />}
      {report && <CanonVisitReport />}
      <a className="mt-8 inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="/">Back to the map</a>
    </main>
  );
}
