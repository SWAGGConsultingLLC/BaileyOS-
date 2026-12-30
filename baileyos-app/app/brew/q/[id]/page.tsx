import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { JsonLd } from '@/components/JsonLd';
import { QuestionBallot } from '@/components/brew/QuestionBallot';
import { ballotInitial } from '@/lib/brew/ballot';
import { readPublicQuestion } from '@/lib/brew/catalog';
import { questionKey } from '@/lib/brew/questions';
import { BREWING_DESCRIPTION } from '@/lib/seo/copy';
import { baileyosJsonLd } from '@/lib/seo/jsonld';
import { GATE_IMAGE_PATH, publicPageMetadata } from '@/lib/seo/metadata';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  if (!questionKey(params.id)) return { title: '360° Brewing', robots: { index: false, follow: false } };
  return publicPageMetadata({
    title: `360° Brewing | Question #${params.id}`,
    description: BREWING_DESCRIPTION,
    path: `/brew/q/${params.id}`,
    imagePath: GATE_IMAGE_PATH,
  });
}

export default async function QuestionPage({ params }: { params: { id: string } }) {
  if (!questionKey(params.id)) notFound();
  const question = await readPublicQuestion(params.id);
  if (!question) notFound();
  return (
    <>
      <JsonLd data={baileyosJsonLd()} />
      <QuestionBallot questionId={question.id} place="question" initial={ballotInitial(question)} />
    </>
  );
}
