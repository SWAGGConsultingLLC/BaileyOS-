import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { JsonLd } from '@/components/JsonLd';
import { QuestionBallot } from '@/components/brew/QuestionBallot';
import { ballotInitial } from '@/lib/brew/ballot';
import { readPublicQuestion } from '@/lib/brew/catalog';
import { questionKey } from '@/lib/brew/questions';
import { baileyosJsonLd } from '@/lib/seo/jsonld';
import { siteUrl } from '@/lib/seo/site';
import { questionShareMetadata } from '@/lib/seo/share';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  if (!questionKey(params.id)) return { title: '360° Brewing', robots: { index: false, follow: false } };
  let prompt: string | null = null;
  try {
    const question = await readPublicQuestion(params.id);
    prompt = question?.prompt ?? null;
  } catch {
    prompt = null;
  }
  return questionShareMetadata({
    id: params.id,
    path: `/brew/q/${params.id}`,
    prompt,
  });
}

export default async function QuestionPage({ params }: { params: { id: string } }) {
  if (!questionKey(params.id)) notFound();
  const question = await readPublicQuestion(params.id);
  if (!question) notFound();
  return (
    <>
      <JsonLd data={baileyosJsonLd(siteUrl(), `/brew/q/${question.id}`)} />
      <QuestionBallot questionId={question.id} place="question" initial={ballotInitial(question)} />
    </>
  );
}
