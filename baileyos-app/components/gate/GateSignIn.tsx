'use client';

import React, { useEffect, useState } from 'react';
import { SuiteSignInButtons } from '@/components/SuiteSignInButtons';
import { GATE_NEXT_KEY, humanNextPath } from '@/lib/gate/policy';
import { enabledAuthProviders, type SuiteOauthProvider } from '@/lib/suite/providers';
import { suiteEnabled } from '@/lib/suite/verify';
import { suiteSupabase } from '@/lib/supabaseBrowser';

function signinNote(providers: SuiteOauthProvider[]): string {
  const names = providers.map(provider => {
    if (provider === 'google') return 'Google';
    if (provider === 'x') return 'X';
    if (provider === 'facebook') return 'Facebook';
    return 'LinkedIn';
  });
  const list = names.length <= 1
    ? (names[0] ?? 'LinkedIn')
    : `${names.slice(0, -1).join(', ')}, or ${names[names.length - 1]}`;
  return `Sign in with ${list} through 360 Brewing to enter the BaileyOS suite. The 81 Canon is free to read, with no sign-in.`;
}

export function GateSignIn({
  nextPath,
  providers = enabledAuthProviders(),
}: {
  nextPath: string;
  providers?: SuiteOauthProvider[];
}) {
  const next = humanNextPath(nextPath) ?? '/launch';
  const [ready, setReady] = useState(false);
  const [note, setNote] = useState('Checking this browser…');

  useEffect(() => {
    let cancel = false;
    const finish = async () => {
      try { sessionStorage.setItem(GATE_NEXT_KEY, next); } catch { /* the return can still open the launcher */ }
      if (!suiteEnabled()) {
        if (!cancel) setNote('Sign-in is not turned on for this map.');
        return;
      }
      const client = suiteSupabase();
      const session = client ? await client.auth.getSession() : null;
      const token = session?.data.session?.access_token;
      if (token) {
        const saved = await fetch('/api/gate/session', {
          method: 'POST',
          headers: { authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        if (saved.ok && !cancel) {
          window.location.replace(next);
          return;
        }
      }
      if (!cancel) setReady(true);
    };
    finish().catch(() => { if (!cancel) setNote('Could not prepare sign-in.'); });
    return () => { cancel = true; };
  }, [next]);

  return (
    <div className="gate-signin">
      <div className="actions">
        {ready ? (
          <SuiteSignInButtons
            redirectTo={typeof window === 'undefined' ? 'https://baileyos-app.vercel.app/suite' : `${window.location.origin}/suite`}
            providers={providers}
            variant="gate"
          />
        ) : (
          <p className="hero-note" role="status">{note}</p>
        )}
        <a className="btn btn-secondary" href="/canon">Read the 81 Canon</a>
      </div>
      <p className="hero-note" id="signin-note">{signinNote(providers)}</p>
    </div>
  );
}
