import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { QuestionBallot } from '@/components/brew/QuestionBallot';
import { ballotInitial } from '@/lib/brew/ballot';
import { QUESTION_ID } from '@/lib/brew/question001';
import { readPublicQuestion } from '@/lib/brew/catalog';
import { questionKey } from '@/lib/brew/questions';
import { questionShareMetadata } from '@/lib/seo/share';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  if (!questionKey(params.id) || params.id === QUESTION_ID) {
    return { title: '360° Brewing', robots: { index: false, follow: false } };
  }
  let prompt: string | null = null;
  try {
    const question = await readPublicQuestion(params.id);
    prompt = question?.prompt ?? null;
  } catch {
    prompt = null;
  }
  return questionShareMetadata({
    id: params.id,
    path: `/brew/q/${params.id}/vote`,
    prompt,
  });
}

export default async function QuestionVotePage({ params }: { params: { id: string } }) {
  if (!questionKey(params.id) || params.id === QUESTION_ID) notFound();
  const question = await readPublicQuestion(params.id);
  if (!question) notFound();
  return <QuestionBallot questionId={question.id} place="vote" initial={ballotInitial(question)} />;
}
