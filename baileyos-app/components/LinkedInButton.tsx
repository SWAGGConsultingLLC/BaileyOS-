import React from 'react';
import { rememberTappedSuiteFlow } from '@/lib/suite/flow';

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

export function LinkedInButton({ href, label, onClick, variant = 'default' }: { href: string; label: string; onClick?: () => void; variant?: 'default' | 'gate' }) {
  const gate = variant === 'gate';
  return (
    <a
      href={href}
      aria-label={label}
      aria-describedby={gate ? 'signin-note' : undefined}
      onClick={() => { rememberTappedSuiteFlow(href); onClick?.(); }}
      className={gate
        ? 'btn btn-primary'
        : 'inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-full bg-[#0A66C2] px-4 text-center text-base font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'}
    >
      <LinkedInMark gate={gate} />
      {label}
    </a>
  );
}
