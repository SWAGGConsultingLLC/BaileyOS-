import type { Metadata } from 'next';
import { BackToMap } from '@/components/BackToMap';
import { BrewLogo } from '@/components/BrewLogo';
import { BrewNav, brewTextLinkClass } from '@/components/brew/BrewNav';
import { JsonLd } from '@/components/JsonLd';
import { ResultsBlock } from '@/components/brew/ResultsBlock';
import { MISSION_PATH, QUESTION_DESCRIPTION, QUESTION_ID, QUESTION_IMAGE, QUESTION_PROMPT, QUESTION_TITLE, type PublicResults } from '@/lib/brew/question001';
import { readPublicResults } from '@/lib/brew/store';
import { baileyosJsonLd } from '@/lib/seo/jsonld';
import { siteUrl } from '@/lib/seo/site';
import { publicPageMetadata } from '@/lib/seo/metadata';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = publicPageMetadata({
  title: QUESTION_TITLE,
  description: QUESTION_DESCRIPTION,
  path: '/brew/q/001',
  imageUrl: QUESTION_IMAGE,
});

export default async function QuestionPreview() {
  let results: PublicResults | null = null;
  try {
    results = await readPublicResults(QUESTION_ID);
  } catch {
    results = null;
  }

  return (
    <>
      <JsonLd data={baileyosJsonLd(siteUrl(), '/brew/q/001')} />
      <main className="mx-auto max-w-xl px-4 py-10">
        <BrewLogo />
        <h1 className="mt-2 text-3xl font-bold">{QUESTION_TITLE}</h1>
        <p className="mt-4 text-lg text-gray-200">{QUESTION_DESCRIPTION}</p>
        <p className="mt-4 text-gray-300">{QUESTION_PROMPT}</p>
        {results?.message && <p className="mt-4 text-lg font-semibold text-amber-50" role="status">{results.message}</p>}
        {results ? <ResultsBlock total={results.total} options={results.options} /> : <p className="mt-4 text-amber-100">The archived results could not be read.</p>}
        <a className="mt-8 inline-flex min-h-12 items-center rounded-lg bg-white px-4 font-semibold text-black" href={MISSION_PATH}>Read the mission</a>
        <BrewNav>
          <a className={brewTextLinkClass} href="/brew/q/001/verify">Outside reviewers can check the vote log.</a>
          <a className={brewTextLinkClass} href="/brewing">Back to 360° Brewing</a>
          <BackToMap flush />
        </BrewNav>
      </main>
    </>
  );
}
