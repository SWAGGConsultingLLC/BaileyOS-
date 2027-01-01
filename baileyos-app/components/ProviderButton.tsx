'use client';

import React from 'react';
import { rememberTappedSuiteFlow } from '@/lib/suite/flow';
import type { SuiteOauthProvider } from '@/lib/suite/providers';

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M12 10.2v3.6h5.1c-.2 1.2-1.5 3.6-5.1 3.6-3.1 0-5.6-2.5-5.6-5.6S8.9 6.2 12 6.2c1.8 0 2.9.7 3.6 1.4l2.4-2.4C16.7 3.9 14.6 3 12 3 7 3 3 7 3 12s4 9 9 9c5.2 0 8.6-3.6 8.6-8.7 0-.6-.1-1-.2-1.5H12z" />
    </svg>
  );
}

function XMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path fill="currentColor" d="M14.7 10.4 22 2h-2.2l-6.3 7.2L8.3 2H2l7.7 11.1L2 22h2.2l6.8-7.8L15.7 22H22l-7.3-11.6zm-2.4 2.7-.8-1.1L5 3.5h2.7l5.1 7.2.8 1.1 6.6 9.3h-2.7l-5.2-7.9z" />
    </svg>
  );
}

function FacebookMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path fill="currentColor" d="M14.5 8.5V6.8c0-.7.5-1.3 1.3-1.3H17V3h-2.2C12.2 3 11 4.6 11 6.8v1.7H9v2.7h2V21h3.5v-9.8h2.3l.4-2.7h-2.7z" />
    </svg>
  );
}

function LinkedInMark({ gate = false }: { gate?: boolean }) {
  if (gate) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path fill="currentColor" d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45z" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" focusable="false">
      <rect width="24" height="24" rx="3" fill="white" />
      <path fill="#0A66C2" d="M6.1 9.2H3.6V20h2.5V9.2zM4.85 3.6C4 3.6 3.3 4.3 3.3 5.15s.7 1.55 1.55 1.55 1.55-.7 1.55-1.55S5.7 3.6 4.85 3.6zM20.4 13.4c0-2.9-1.55-4.25-3.62-4.25-1.67 0-2.42.92-2.84 1.56V9.2H11.5c.03.7 0 10.8 0 10.8h2.5v-6.03c0-.32.02-.65.12-.88.26-.65.86-1.32 1.86-1.32 1.31 0 1.84 1 1.84 2.46V20H20.4v-6.6z" />
    </svg>
  );
}

function Mark({ provider, gate }: { provider: SuiteOauthProvider; gate: boolean }) {
  if (provider === 'google') return <GoogleMark />;
  if (provider === 'x') return <XMark />;
  if (provider === 'facebook') return <FacebookMark />;
  return <LinkedInMark gate={gate} />;
}

const DEFAULT_CLASS: Record<SuiteOauthProvider, string> = {
  google: 'inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-full bg-white px-4 text-center text-base font-semibold text-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
  x: 'inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-full bg-black px-4 text-center text-base font-semibold text-white ring-1 ring-white/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
  linkedin_oidc: 'inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-full bg-[#0A66C2] px-4 text-center text-base font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
  facebook: 'inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-full bg-[#1877F2] px-4 text-center text-base font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
};

export function ProviderButton({
  href,
  label,
  provider,
  onClick,
  variant = 'default',
}: {
  href: string;
  label: string;
  provider: SuiteOauthProvider;
  onClick?: () => void;
  variant?: 'default' | 'gate';
}) {
  const gate = variant === 'gate';
  return (
    <a
      href={href}
      aria-label={label}
      aria-describedby={gate ? 'signin-note' : undefined}
      onClick={() => { rememberTappedSuiteFlow(href); onClick?.(); }}
      className={gate ? `btn btn-provider btn-${provider}` : DEFAULT_CLASS[provider]}
    >
      <Mark provider={provider} gate={gate} />
      {label}
    </a>
  );
}
