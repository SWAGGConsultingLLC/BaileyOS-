import { notFound } from 'next/navigation';
import { BackToMap } from '@/components/BackToMap';
import { BrewLogo } from '@/components/BrewLogo';
import { BrewNav, brewTextLinkClass } from '@/components/brew/BrewNav';
import { VoteLog } from '@/components/VoteLog';
import { readPublicQuestion } from '@/lib/brew/catalog';
import { readVerification } from '@/lib/brew/store';
import { questionKey, questionPath } from '@/lib/brew/questions';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function QuestionVerifyPage({ params }: { params: { id: string } }) {
  if (!questionKey(params.id)) notFound();
  const question = await readPublicQuestion(params.id);
  if (!question) notFound();
  let log: Awaited<ReturnType<typeof readVerification>> | null = null;
  try {
    log = await readVerification(question.id);
  } catch {
    log = null;
  }
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <BrewLogo />
      <h1 className="mt-2 text-3xl font-bold">Question #{question.id} vote log</h1>
      <p className="mt-4 text-gray-300">Each row is a time, an option, and a receipt. The receipt is a per-question hash. It does not show who voted.</p>
      {log ? <VoteLog initial={log} src={`/api/brew/q/${question.id}/verify`} /> : <p className="mt-4 text-amber-100">The vote log could not be read.</p>}
      <BrewNav>
        <a className={brewTextLinkClass} href={questionPath(question.id)}>Back to the question</a>
        <BackToMap flush />
      </BrewNav>
    </main>
  );
}
