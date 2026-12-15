'use client';

import React, { useEffect, useState } from 'react';
import { CanonAside } from '@/components/gate/CanonAside';
import { LinkedInButton } from '@/components/LinkedInButton';
import { prepareSuiteHref } from '@/components/SuiteEntrance';
import { GATE_NEXT_KEY, safeNextPath } from '@/lib/gate/policy';
import { suiteEnabled } from '@/lib/suite/verify';
import { suiteSupabase } from '@/lib/supabaseBrowser';

export function GateSignIn({ nextPath }: { nextPath: string }) {
  const next = safeNextPath(nextPath) ?? '/launch';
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
    <div className="mt-8 grid gap-6 md:grid-cols-[minmax(0,1fr)_16rem]">
      <section className="rounded-2xl border border-gray-800 p-4" aria-labelledby="gate-signin">
        <h2 id="gate-signin" className="text-sm font-bold tracking-widest text-gray-400">SUITE SIGN-IN</h2>
        <p className="mt-2 text-sm text-gray-300">Continue with the LinkedIn sign-in already used for 360° Brewing. Email on the map stays separate.</p>
        {href ? (
          <div className="mt-4">
            <LinkedInButton href={href} label="Continue with LinkedIn" />
          </div>
        ) : (
          <p className="mt-4 text-sm text-gray-200" role="status">{note}</p>
        )}
        <a className="mt-4 inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="/">360° Brewing map</a>
      </section>
      <CanonAside />
    </div>
  );
}
