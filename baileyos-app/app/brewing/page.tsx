import type { Metadata } from 'next';
import { BrewingHomeView } from '@/components/brew/BrewingHome';
import { JsonLd } from '@/components/JsonLd';
import { readActiveBrewQuestion } from '@/lib/brew/catalog';
import { QUESTION_PROMPT } from '@/lib/brew/question001';
import { baileyosJsonLd } from '@/lib/seo/jsonld';
import { siteUrl } from '@/lib/seo/site';
import { brewingShareMetadata } from '@/lib/seo/share';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = brewingShareMetadata();

export default async function BrewingHome() {
  let id = '001';
  let prompt = QUESTION_PROMPT;
  try {
    const active = await readActiveBrewQuestion();
    if (active.prompt) {
      id = active.id;
      prompt = active.prompt;
    }
  } catch {
    id = '001';
    prompt = QUESTION_PROMPT;
  }

  return (
    <>
      <JsonLd data={baileyosJsonLd(siteUrl(), '/brewing')} />
      <BrewingHomeView id={id} prompt={prompt} />
    </>
  );
}
