'use client';

import React, { useEffect, useState } from 'react';
import { suiteSupabase } from '@/lib/supabaseBrowser';
import { BackToMap } from '@/components/BackToMap';
import { BrewLogo } from '@/components/BrewLogo';
import { linkedInReturnInProgress, prepareSuiteHref } from '@/components/SuiteEntrance';
import { rememberTappedSuiteFlow } from '@/lib/suite/flow';
import { BREW_RETURN_KEY, closedQuestionMessage, questionIsClosed, voteLabel, votingClosesMessage, type PublicResults, type PublicTally, type VoteOption } from '@/lib/brew/question001';
import { questionPath } from '@/lib/brew/questions';
import { BrewNav, brewTextLinkClass } from './BrewNav';
import { ResultsBlock } from './ResultsBlock';

type Mine = { option: VoteOption | null; label: string | null };
type QuestionBody = Partial<PublicResults> & { id?: string; prompt?: string; error?: string };

export type BallotInitial = {
  prompt: string;
  message: string;
  closed: boolean;
  total: number;
  options: PublicTally['options'];
};

export function ballotInitial(question: BallotInitial): BallotInitial {
  return {
    prompt: question.prompt,
    message: question.message,
    closed: question.closed,
    total: question.total,
    options: question.options,
  };
}

const LINKEDIN_VOTE = 'Voting needs a LinkedIn sign-in. These choices sign you in with LinkedIn and bring you back to this question.';

function applyWindow(body: QuestionBody, setClosed: (value: boolean) => void, setWindowMessage: (value: string) => void) {
  if (typeof body.closes_at !== 'string' && body.closed !== true) return;
  const closesAt = typeof body.closes_at === 'string' ? body.closes_at : null;
  const isClosed = body.closed === true || questionIsClosed(closesAt);
  setClosed(isClosed);
  if (typeof body.message === 'string' && body.message) setWindowMessage(body.message);
  else if (isClosed) setWindowMessage(closedQuestionMessage(closesAt));
  else if (closesAt) setWindowMessage(votingClosesMessage(closesAt));
}

export function QuestionBallot({ questionId, initial, place = 'question' }: { questionId: string; initial?: BallotInitial; place?: 'question' | 'vote' }) {
  const path = questionPath(questionId);
  const votePath = `${path}/vote`;
  const seeded = initial !== undefined;
  const [prompt, setPrompt] = useState(initial?.prompt ?? '');
  const [tally, setTally] = useState<PublicTally | null>(initial ? { total: initial.total, options: initial.options } : null);
  const [mine, setMine] = useState<Mine | null>(null);
  const [needsLinkedIn, setNeedsLinkedIn] = useState(true);
  const [href, setHref] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState(initial?.closed ?? false);
  const [windowMessage, setWindowMessage] = useState(initial?.message ?? '');
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let cancel = false;
    fetch(`/api/brew/q/${questionId}/results`, { cache: 'no-store' }).then(async res => {
      const body = await res.json().catch(() => ({}));
      if (cancel) return;
      if (!res.ok || typeof body.prompt !== 'string') {
        if (!seeded) setMissing(true);
        return;
      }
      setPrompt(body.prompt);
      if (typeof body.total === 'number' && Array.isArray(body.options)) setTally(body);
      applyWindow(body, setClosed, setWindowMessage);
    }).catch(() => { if (!cancel && !seeded) setMissing(true); });
    if (!linkedInReturnInProgress(window.location.href)) {
      prepareSuiteHref(window.location.origin + '/suite').then(ready => {
        if (!cancel && 'href' in ready) setHref(ready.href);
      }).catch(() => undefined);
    }
    const client = suiteSupabase();
    if (!client) return () => { cancel = true; };
    client.auth.getSession().then(async ({ data }) => {
      const token = data.session?.access_token;
      if (!token) {
        if (!cancel) setNeedsLinkedIn(true);
        return;
      }
      const res = await fetch(`/api/brew/q/${questionId}/vote`, { headers: { authorization: `Bearer ${token}` }, cache: 'no-store' });
      if (cancel) return;
      if (!res.ok) {
        setNeedsLinkedIn(true);
        return;
      }
      const body = await res.json();
      setNeedsLinkedIn(false);
      setMine({ option: body.option ?? null, label: body.label ?? null });
    }).catch(() => { if (!cancel) setNeedsLinkedIn(true); });
    return () => { cancel = true; };
  }, [questionId, seeded]);

  async function choose(option: VoteOption) {
    const client = suiteSupabase();
    if (!client) return;
    setBusy(true);
    const { data } = await client.auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      setBusy(false);
      setNeedsLinkedIn(true);
      setNotice(LINKEDIN_VOTE);
      return;
    }
    const res = await fetch(`/api/brew/q/${questionId}/vote`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ option }),
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.status === 401) {
      setNeedsLinkedIn(true);
      setNotice(LINKEDIN_VOTE);
      return;
    }
    if (res.status === 409 || body.closed) {
      const closesAt = typeof body.closes_at === 'string' ? body.closes_at : null;
      setClosed(true);
      setWindowMessage(typeof body.error === 'string' ? body.error : closedQuestionMessage(closesAt));
      setNotice('');
      const results = await fetch(`/api/brew/q/${questionId}/results`, { cache: 'no-store' }).then(item => item.json()).catch(() => null);
      if (results && typeof results.total === 'number') {
        setTally(results);
        applyWindow(results, setClosed, setWindowMessage);
      }
      return;
    }
    if (!res.ok || !body.option) {
      setNotice('The vote could not be recorded.');
      return;
    }
    setMine({ option: body.option, label: body.label });
    const results = await fetch(`/api/brew/q/${questionId}/results`, { cache: 'no-store' }).then(item => item.json()).catch(() => null);
    if (results && typeof results.total === 'number') {
      setTally(results);
      applyWindow(results, setClosed, setWindowMessage);
    }
  }

  const showChoices = !missing && !closed && !mine?.option;
  const options = tally?.options ?? [];

  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <BrewLogo />
      <h1 className="mt-2 text-3xl font-bold">Question #{questionId}</h1>
      {missing ? <p className="mt-4 text-lg text-amber-100" role="alert">This question could not be read.</p> : <p className="mt-4 text-lg text-gray-200">{prompt}</p>}
      {windowMessage && <p className="mt-4 text-lg font-semibold text-amber-50" role="status">{windowMessage}</p>}
      {mine?.option && <p className="mt-4 text-lg font-semibold text-amber-50" role="status">Your vote is recorded. {mine.label ?? voteLabel(mine.option)}</p>}
      {showChoices && (needsLinkedIn || notice) && (
        <div className="mt-6 rounded-xl border-2 border-amber-200 bg-amber-950 px-4 py-4 text-lg font-semibold text-amber-50" role={notice ? 'alert' : 'status'}>
          {needsLinkedIn && <p>{LINKEDIN_VOTE}</p>}
          {notice && notice !== LINKEDIN_VOTE && <p className={needsLinkedIn ? 'mt-2' : ''}>{notice}</p>}
        </div>
      )}
      {showChoices && (
        <div className="mt-6 space-y-3">
          {options.map(item => needsLinkedIn ? (
            <a key={item.option} href={href ?? undefined} onClick={() => { if (href) rememberTappedSuiteFlow(href); sessionStorage.setItem(BREW_RETURN_KEY, votePath); }} className={`flex min-h-12 w-full items-center rounded-lg bg-white px-4 py-3 font-semibold text-black ${href ? '' : 'pointer-events-none opacity-60'}`}>
              {item.option}. {item.label}
            </a>
          ) : (
            <button key={item.option} type="button" disabled={busy} onClick={() => choose(item.option)} className="flex min-h-12 w-full items-center rounded-lg bg-white px-4 py-3 text-left font-semibold text-black disabled:opacity-60">
              {item.option}. {item.label}
            </button>
          ))}
        </div>
      )}
      {tally && <ResultsBlock total={tally.total} options={tally.options} />}
      <BrewNav>
        {place === 'vote' && <a className={brewTextLinkClass} href={path}>Back to the question</a>}
        {place === 'question' && <a className={brewTextLinkClass} href={`${path}/verify`}>Outside reviewers can check the vote log.</a>}
        {questionId !== '001' && <a className={brewTextLinkClass} href="/brew/q/001">Question #001 archive</a>}
        {place === 'question' && <a className={brewTextLinkClass} href="/brewing">Back to 360° Brewing</a>}
        <BackToMap flush />
      </BrewNav>
    </main>
  );
}
