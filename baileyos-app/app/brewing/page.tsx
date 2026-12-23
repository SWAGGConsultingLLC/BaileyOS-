import type { Metadata } from 'next';
import { BrewingHomeView } from '@/components/brew/BrewingHome';
import { JsonLd } from '@/components/JsonLd';
import { readActiveBrewQuestion } from '@/lib/brew/catalog';
import { QUESTION_PROMPT } from '@/lib/brew/question001';
import { BREWING_DESCRIPTION, BREWING_TITLE } from '@/lib/seo/copy';
import { baileyosJsonLd } from '@/lib/seo/jsonld';
import { publicPageMetadata } from '@/lib/seo/metadata';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = publicPageMetadata({
  title: BREWING_TITLE,
  description: BREWING_DESCRIPTION,
  path: '/brewing',
});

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
      <JsonLd data={baileyosJsonLd()} />
      <BrewingHomeView id={id} prompt={prompt} />
    </>
  );
}
