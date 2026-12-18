import { notFound } from 'next/navigation';
import { QuestionBallot } from '@/components/brew/QuestionBallot';
import { ballotInitial } from '@/lib/brew/ballot';
import { QUESTION_ID } from '@/lib/brew/question001';
import { readPublicQuestion } from '@/lib/brew/catalog';
import { questionKey } from '@/lib/brew/questions';

export const dynamic = 'force-dynamic';

export default async function QuestionVotePage({ params }: { params: { id: string } }) {
  if (!questionKey(params.id) || params.id === QUESTION_ID) notFound();
  const question = await readPublicQuestion(params.id);
  if (!question) notFound();
  return <QuestionBallot questionId={question.id} place="vote" initial={ballotInitial(question)} />;
}
