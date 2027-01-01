'use client';

import React, { useEffect, useState } from 'react';
import { ProviderButton } from '@/components/ProviderButton';
import { linkedInReturnInProgress, prepareSuiteHref } from '@/components/SuiteEntrance';
import { enabledAuthProviders, providerButtonLabel, type SuiteOauthProvider } from '@/lib/suite/providers';
import { suiteAuthorizeHref, suiteConfig, suiteEnabled } from '@/lib/suite/verify';

export function SuiteSignInButtons({
  redirectTo,
  providers = enabledAuthProviders(),
  variant = 'default',
  kind = 'sign-in',
  onPick,
}: {
  redirectTo: string;
  providers?: SuiteOauthProvider[];
  variant?: 'default' | 'gate';
  kind?: 'sign-in' | 'check-in';
  onPick?: () => void;
}) {
  const [hrefs, setHrefs] = useState<Partial<Record<SuiteOauthProvider, string>>>({});
  const [note, setNote] = useState('Preparing sign-in…');
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancel = false;
    const finish = async () => {
      if (!suiteEnabled()) {
        if (!cancel) {
          setNote('Sign-in is not turned on for this map.');
          setDone(true);
        }
        return;
      }
      if (typeof window !== 'undefined' && linkedInReturnInProgress(window.location.href)) {
        if (!cancel) {
          setNote('A sign-in return is already open.');
          setDone(true);
        }
        return;
      }
      const next: Partial<Record<SuiteOauthProvider, string>> = {};
      const config = suiteConfig();
      for (const provider of providers) {
        const prepared = await prepareSuiteHref(redirectTo, provider);
        if ('href' in prepared) {
          next[provider] = prepared.href;
          continue;
        }
        if (!config) continue;
        const fallback = new URL(config.url + '/auth/v1/authorize');
        fallback.searchParams.set('provider', provider);
        fallback.searchParams.set('redirect_to', redirectTo);
        const kept = suiteAuthorizeHref(fallback.toString(), config);
        if (kept) next[provider] = kept;
      }
      if (cancel) return;
      setHrefs(next);
      setDone(true);
      if (Object.keys(next).length === 0) setNote('Sign-in is not ready yet.');
    };
    finish().catch(() => {
      if (!cancel) {
        setNote('Could not prepare sign-in.');
        setDone(true);
      }
    });
    return () => { cancel = true; };
  }, [providers, redirectTo]);

  const ready = providers.filter(provider => hrefs[provider]);
  if (!done) {
    return <p className={variant === 'gate' ? 'hero-note' : 'text-sm text-gray-300'} role="status">{note}</p>;
  }
  if (ready.length === 0) {
    return <p className={variant === 'gate' ? 'hero-note' : 'text-sm text-gray-300'} role="status">{note}</p>;
  }

  return (
    <div className={variant === 'gate' ? 'gate-providers' : 'grid gap-3'}>
      {ready.map(provider => (
        <ProviderButton
          key={provider}
          href={hrefs[provider] as string}
          provider={provider}
          label={providerButtonLabel(provider, kind)}
          variant={variant}
          onClick={onPick}
        />
      ))}
    </div>
  );
}
