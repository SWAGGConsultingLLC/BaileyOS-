import type { Metadata } from 'next';
import { BackToMap } from '@/components/BackToMap';
import { BrewLogo } from '@/components/BrewLogo';
import { JsonLd } from '@/components/JsonLd';
import { MISSION_BODY, MISSION_TITLE, QUESTION_VOTE_PATH } from '@/lib/brew/question001';
import { BREW_MISSION_DESCRIPTION, BREW_MISSION_TITLE } from '@/lib/seo/copy';
import { baileyosJsonLd } from '@/lib/seo/jsonld';
import { publicPageMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = publicPageMetadata({
  title: BREW_MISSION_TITLE,
  description: BREW_MISSION_DESCRIPTION,
  path: '/brew/mission',
});

export default function MissionPage() {
  return (
    <>
      <JsonLd data={baileyosJsonLd()} />
      <main className="mx-auto max-w-xl px-4 py-10">
        <BrewLogo />
        <h1 className="mt-2 text-3xl font-bold">{MISSION_TITLE}</h1>
        <p className="mt-4 text-lg text-gray-200">{MISSION_BODY}</p>
        <a className="mt-8 inline-flex min-h-12 items-center rounded-lg bg-white px-4 font-semibold text-black" href={QUESTION_VOTE_PATH}>Continue</a>
        <div className="mt-4"><BackToMap /></div>
      </main>
    </>
  );
}
