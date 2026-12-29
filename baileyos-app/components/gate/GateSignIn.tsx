'use client';

import React, { useEffect, useState } from 'react';
import { LinkedInButton } from '@/components/LinkedInButton';
import { prepareSuiteHref } from '@/components/SuiteEntrance';
import { GATE_NEXT_KEY, humanNextPath } from '@/lib/gate/policy';
import { suiteEnabled } from '@/lib/suite/verify';
import { suiteSupabase } from '@/lib/supabaseBrowser';

export function GateSignIn({ nextPath }: { nextPath: string }) {
  const next = humanNextPath(nextPath) ?? '/launch';
  const [href, setHref] = useState<string | null>(null);
  const [note, setNote] = useState('Preparing LinkedIn sign-in…');

  useEffect(() => {
    let cancel = false;
    const finish = async () => {
      try { sessionStorage.setItem(GATE_NEXT_KEY, next); } catch { /* the return can still open the launcher */ }
      if (!suiteEnabled()) {
        if (!cancel) setNote('LinkedIn sign-in is not turned on for this map.');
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
      const prepared = await prepareSuiteHref(`${window.location.origin}/suite`);
      if (cancel) return;
      if ('href' in prepared) setHref(prepared.href);
      else setNote(prepared.error);
    };
    finish().catch(() => { if (!cancel) setNote('Could not prepare the LinkedIn sign-in.'); });
    return () => { cancel = true; };
  }, [next]);

  return (
    <div className="gate-signin">
      <div className="actions">
        {href ? (
          <LinkedInButton href={href} label="Sign in with LinkedIn" variant="gate" />
        ) : (
          <p className="hero-note" role="status">{note}</p>
        )}
        <a className="btn btn-secondary" href="/canon">Read the 81 Canon</a>
      </div>
      <p className="hero-note" id="signin-note">Sign in with LinkedIn through 360 Brewing to enter the BaileyOS suite. The 81 Canon is free to read, with no sign-in.</p>
      <p className="later-signin">Google and X sign-in are not offered yet. A place is kept for them later.</p>
    </div>
  );
}
