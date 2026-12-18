import React from 'react';
import { BrewLogo } from '@/components/BrewLogo';
import { BREWING_PLACE_LINE } from '@/lib/brew/question001';
import { questionPath } from '@/lib/brew/questions';
import { BrewNav, brewTextLinkClass } from './BrewNav';

export function BrewingHomeView({ id, prompt }: { id: string; prompt: string }) {
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <BrewLogo />
      <h1 className="mt-2 text-3xl font-bold">Welcome</h1>
      <p className="mt-4 text-lg text-gray-200">{BREWING_PLACE_LINE}</p>
      <h2 className="mt-6 text-xl font-semibold text-white">Question #{id}</h2>
      <p className="mt-3 text-lg text-gray-200">{prompt}</p>
      <BrewNav>
        <a className={brewTextLinkClass} href={questionPath(id)}>
          {id === '001' ? 'Open Question #001' : `Open Question #${id}`}
        </a>
        {id !== '001' && (
          <a className={brewTextLinkClass} href="/brew/q/001">Question #001 archive</a>
        )}
        <a className={brewTextLinkClass} href="/">Back to the map</a>
      </BrewNav>
    </main>
  );
}
