import React from 'react';

export const brewTextLinkClass = 'flex min-h-12 w-full items-center font-semibold text-cyan-300 underline';

export function BrewNav({ children, label = 'Question links' }: { children: React.ReactNode; label?: string }) {
  return (
    <nav className="mt-8 flex w-full flex-col items-stretch gap-2" aria-label={label}>
      {children}
    </nav>
  );
}
