import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { QuestionBallot } from '@/components/brew/QuestionBallot';
import { ballotInitial } from '@/lib/brew/ballot';
import { readPublicQuestion } from '@/lib/brew/catalog';
import { questionKey } from '@/lib/brew/questions';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  if (!questionKey(params.id)) return { title: '360° Brewing', robots: { index: false, follow: false } };
  return { title: `360° Brewing | Question #${params.id}` };
}

export default async function QuestionPage({ params }: { params: { id: string } }) {
  if (!questionKey(params.id)) notFound();
  const question = await readPublicQuestion(params.id);
  if (!question) notFound();
  return <QuestionBallot questionId={question.id} place="question" initial={ballotInitial(question)} />;
}
