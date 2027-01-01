'use client';

import React, { useEffect, useState } from 'react';
import { settleBrowserSessions, suiteSupabase } from '@/lib/supabaseBrowser';
import { BrewLogo } from '@/components/BrewLogo';
import { suiteStatusText } from '@/lib/steward/decide';
import { BREW_RETURN_KEY, MAP_RETURN } from '@/lib/brew/question001';
import { registerSuiteFlow, rememberTappedSuiteFlow } from '@/lib/suite/flow';
import { SUITE_PROVIDER_SCOPES, type SuiteOauthProvider } from '@/lib/suite/providers';
import { suiteAuthorizeHref, suiteConfig, suiteEnabled } from '@/lib/suite/verify';

export type SuiteContinuePhase =
  | { state: 'hidden' }
  | { state: 'preparing' }
  | { state: 'ready'; href: string }
  | { state: 'error'; message: string };

export function SuiteBadge({ status }: { status: { recorded: boolean; steward: boolean } | null }) {
  const text = suiteStatusText(status);
  if (!text) return null;
  return <p className="mt-2 text-sm font-semibold text-amber-100" role="status">{text}</p>;
}

export function suiteContinueLabel(href: string): string {
  if (href === '/steward') return 'Open the Steward Consensus Report';
  if (href === '/brewing') return 'Open 360° Brewing';
  return 'Continue to 360° Brewing';
}

export function SuiteContinue({ phase, status = null }: { phase: SuiteContinuePhase; status?: { recorded: boolean; steward: boolean } | null }) {
  if (phase.state === 'hidden' && !status) return null;
  const signedIn = status?.recorded === true;
  return (
    <section className="mt-6 rounded-2xl border border-gray-800 p-4" aria-labelledby="suite-heading">
      <BrewLogo size={64} />
      <h2 id="suite-heading" className="mt-3 text-sm font-bold tracking-widest text-gray-400">360° BREWING</h2>
      <SuiteBadge status={status} />
      <p className="mt-2 text-sm text-gray-300">{signedIn
        ? 'You are signed in to 360° Brewing on this map.'
        : 'Continue to 360° Brewing to sign in. The link leaves this map and returns here. Do not choose Sign up. The email account on this page stays separate.'}</p>
      {phase.state === 'preparing' && <p className="mt-4 text-sm text-gray-200" role="status">Preparing the 360° Brewing sign-in…</p>}
      {phase.state === 'error' && <p className="mt-4 text-sm text-amber-100" role="alert">{phase.message}</p>}
      {phase.state === 'ready' && (
        <a href={phase.href} onClick={() => { rememberTappedSuiteFlow(phase.href); if (phase.href.startsWith('https://')) sessionStorage.setItem(BREW_RETURN_KEY, MAP_RETURN); }} className="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-white px-4 text-center font-semibold text-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300">
          {suiteContinueLabel(phase.href)}
        </a>
      )}
      {signedIn && <a className="mt-3 inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="/brew/q/001">Question #001</a>}
    </section>
  );
}

type PrepareResult = { href: string; flowId?: string | null } | { error: string };

const preparedHrefs = new Map<string, Promise<PrepareResult>>();

/** A LinkedIn return is in the address. Preparing another sign-in would replace its saved check. */
export function linkedInReturnInProgress(href: string): boolean {
  try {
    const url = new URL(href);
    if (url.hash.includes('access_token')) return false;
    return url.searchParams.has('code');
  } catch {
    return false;
  }
}

/** One saved sign-in check per provider and return address. A second call reuses it instead of replacing the check. */
export function beginSuiteHref(
  redirectTo: string,
  start: (redirectTo: string) => Promise<PrepareResult>,
  provider: SuiteOauthProvider | string = 'linkedin_oidc',
): Promise<PrepareResult> {
  if (typeof window !== 'undefined' && linkedInReturnInProgress(window.location.href)) {
    return Promise.resolve({ error: 'A sign-in return is already open.' });
  }
  const key = `${provider}:${redirectTo}`;
  const existing = preparedHrefs.get(key);
  if (existing) return existing;
  const promise = start(redirectTo).then(result => {
    if ('error' in result) preparedHrefs.delete(key);
    return result;
  });
  preparedHrefs.set(key, promise);
  return promise;
}

async function createSuiteAuthorizeHref(redirectTo: string, provider: SuiteOauthProvider): Promise<PrepareResult> {
  const config = suiteConfig();
  if (!config) return { error: '360° Brewing sign-in is not turned on for this map.' };
  try {
    const client = suiteSupabase();
    if (!client) return { error: '360° Brewing sign-in is not turned on for this map.' };
    await settleBrowserSessions();
    const startOAuth = client.auth.signInWithOAuth.bind(client.auth) as (credentials: {
      provider: SuiteOauthProvider;
      options?: { redirectTo?: string; scopes?: string; skipBrowserRedirect?: boolean };
    }) => Promise<{ data?: { url?: string | null; flowId?: string | null }; error?: { message?: string } | null }>;
    const scopes = SUITE_PROVIDER_SCOPES[provider];
    const result = await startOAuth({
      provider,
      options: { redirectTo, ...(scopes ? { scopes } : {}), skipBrowserRedirect: true },
    });
    const href = result.data?.url ? suiteAuthorizeHref(result.data.url, config) : null;
    if (result.error || !href) return { error: 'Could not prepare the 360° Brewing sign-in.' };
    registerSuiteFlow(href, result.data?.flowId);
    return { href, flowId: result.data?.flowId ?? null };
  } catch {
    return { error: 'Could not prepare the 360° Brewing sign-in.' };
  }
}

/** Builds the authorize address and stores the return check before the tap. */
export function prepareSuiteHref(redirectTo: string, provider: SuiteOauthProvider = 'linkedin_oidc'): Promise<PrepareResult> {
  return beginSuiteHref(redirectTo, target => createSuiteAuthorizeHref(target, provider), provider);
}

/**
 * The continue control is a real link, prepared before the tap.
 * A scripted redirect after a delay is dropped by some phone browsers.
 */
export function SuiteEntrance({
  prepare = prepareSuiteHref,
  onSignedIn,
}: {
  prepare?: (redirectTo: string, provider?: SuiteOauthProvider) => Promise<PrepareResult>;
  onSignedIn?: (signedIn: boolean) => void;
}) {
  const [phase, setPhase] = useState<SuiteContinuePhase>({ state: 'hidden' });
  const [status, setStatus] = useState<{ recorded: boolean; steward: boolean } | null>(null);

  useEffect(() => {
    if (!suiteEnabled()) return;
    let cancel = false;
    const client = suiteSupabase();
    if (!client) return;
    client.auth.getSession().then(async ({ data }) => {
      const token = data.session?.access_token;
      if (!token || cancel) return;
      const res = await fetch('/api/suite', { method: 'POST', headers: { authorization: `Bearer ${token}` } });
      const body = await res.json().catch(() => ({}));
      if (cancel || !res.ok || typeof body.subject !== 'string') return;
      const next = { recorded: body.recorded === true, steward: body.steward === true };
      setStatus(next);
      if (next.recorded) onSignedIn?.(true);
    }).catch(() => undefined);
    return () => { cancel = true; };
  }, [onSignedIn]);

  useEffect(() => {
    if (!suiteEnabled() || linkedInReturnInProgress(window.location.href)) return;
    if (status?.recorded) {
      setPhase({ state: 'ready', href: status.steward ? '/steward' : '/brewing' });
      return;
    }
    let cancel = false;
    setPhase({ state: 'preparing' });
    const redirectTo = window.location.origin + '/suite';
    prepare(redirectTo, 'linkedin_oidc').then(result => {
      if (cancel) return;
      if ('href' in result) setPhase({ state: 'ready', href: result.href });
      else setPhase({ state: 'error', message: result.error });
    }).catch(() => {
      if (!cancel) setPhase({ state: 'error', message: 'Could not prepare the 360° Brewing sign-in.' });
    });
    return () => { cancel = true; };
  }, [prepare, status]);

  return <SuiteContinue phase={phase} status={status} />;
}
