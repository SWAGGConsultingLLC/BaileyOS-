import { notFound } from 'next/navigation';
import { QuestionBallot } from '@/components/brew/QuestionBallot';
import { QUESTION_ID } from '@/lib/brew/question001';
import { questionKey } from '@/lib/brew/questions';

export const dynamic = 'force-dynamic';

export default function QuestionVotePage({ params }: { params: { id: string } }) {
  if (!questionKey(params.id) || params.id === QUESTION_ID) notFound();
  return <QuestionBallot questionId={params.id} />;
}
