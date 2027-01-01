'use client';

import React, { useEffect, useState } from 'react';
import { exchangeTappedSuiteCode } from '@/lib/suite/flow';
import { suiteSupabase } from '@/lib/supabaseBrowser';
import { SuiteBadge } from '@/components/SuiteEntrance';
import { suiteStatusText } from '@/lib/steward/decide';
import { BREW_RETURN_KEY, brewReturnPath } from '@/lib/brew/question001';
import { GATE_NEXT_KEY, safeNextPath } from '@/lib/gate/policy';
import { suiteCallbackMessage, suiteEnabled } from '@/lib/suite/verify';

export default function SuiteReturn() {
  const [message, setMessage] = useState('Checking the 360° Brewing sign-in.');
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState<{ recorded: boolean; steward: boolean } | null>(null);

  useEffect(() => {
    if (!suiteEnabled()) {
      setMessage('360° Brewing sign-in is not turned on for this map.');
      return;
    }
    const client = suiteSupabase();
    if (!client) {
      setMessage('360° Brewing sign-in is not turned on for this map.');
      return;
    }
    const search = window.location.search;
    const code = new URLSearchParams(search).get('code');
    const finish = async () => {
      let exchangeError: string | null = null;
      if (code) {
        const exchanged = await exchangeTappedSuiteCode((c, o) => client.auth.exchangeCodeForSession(c, o), code);
        exchangeError = exchanged.error?.message ?? null;
      }
      const { data } = await client.auth.getSession();
      const callback = suiteCallbackMessage({
        search,
        exchangeError,
        hasSession: Boolean(data.session?.access_token),
      });
      if (callback.kind !== 'ready' || !data.session?.access_token) {
        setFailed(callback.kind === 'error');
        setMessage(callback.message);
        return;
      }
      const token = data.session.access_token;
      const res = await fetch('/api/suite', {
        method: 'POST',
        headers: { authorization: `Bearer ${token}` },
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || typeof body.subject !== 'string') {
        setFailed(true);
        setMessage('360° Brewing did not confirm this sign-in. The map email account is unchanged.');
        return;
      }
      const saved = await fetch('/api/gate/session', {
        method: 'POST',
        headers: { authorization: `Bearer ${token}` },
        cache: 'no-store',
      }).catch(() => null);
      if (!saved?.ok) {
        setFailed(true);
        setMessage('The sign-in finished, but this browser could not keep the suite session. Stay in this browser and try again.');
        return;
      }
      const gateNext = safeNextPath(sessionStorage.getItem(GATE_NEXT_KEY));
      if (gateNext) {
        sessionStorage.removeItem(GATE_NEXT_KEY);
        window.location.replace(gateNext);
        return;
      }
      const next = { recorded: body.recorded === true, steward: body.steward === true };
      const back = next.recorded ? brewReturnPath(sessionStorage.getItem(BREW_RETURN_KEY)) : null;
      if (back) {
        sessionStorage.removeItem(BREW_RETURN_KEY);
        window.location.replace(back);
        return;
      }
      setStatus(next);
      setFailed(!next.recorded);
      setMessage(suiteStatusText(next) || '360° Brewing did not confirm this sign-in.');
    };
    finish().catch(() => {
      setFailed(true);
      setMessage('360° Brewing did not confirm this sign-in. The map email account is unchanged.');
    });
  }, []);

  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <p className="text-sm font-bold tracking-wide text-gray-400">360° BREWING</p>
      <h1 className="mt-2 text-3xl font-bold">Return from 360° Brewing</h1>
      <SuiteBadge status={status} />
      <p className={`mt-4 text-lg ${failed ? 'text-amber-100' : 'text-gray-200'}`} role={failed ? 'alert' : 'status'}>{message}</p>
      {status?.recorded && (
        <a className="mt-4 inline-flex min-h-12 items-center font-semibold text-white underline" href={status.steward ? '/steward' : '/brewing'}>
          {status.steward ? 'Open the Steward Consensus Report' : 'Open 360° Brewing'}
        </a>
      )}
      {!status && !failed && <p className="mt-3 text-sm text-gray-300">Google, X, LinkedIn, or Facebook asks you to sign in to 360° Brewing. This page stays here and shows the result.</p>}
      <a className="mt-6 inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="/">Back to the map</a>
    </main>
  );
}
