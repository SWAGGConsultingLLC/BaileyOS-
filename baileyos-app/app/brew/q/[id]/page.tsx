import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BackToMap } from '@/components/BackToMap';
import { BrewLogo } from '@/components/BrewLogo';
import { readPublicQuestion } from '@/lib/brew/catalog';
import { questionKey, questionPath } from '@/lib/brew/questions';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  if (!questionKey(params.id)) return { title: '360° Brewing', robots: { index: false, follow: false } };
  return { title: `360° Brewing | Question #${params.id}` };
}

export default async function QuestionPage({ params }: { params: { id: string } }) {
  if (!questionKey(params.id)) notFound();
  const question = await readPublicQuestion(params.id);
  if (!question) notFound();
  const path = questionPath(question.id);
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <BrewLogo />
      <h1 className="mt-2 text-3xl font-bold">360° Brewing | Question #{question.id}</h1>
      <p className="mt-4 text-lg text-gray-200">{question.prompt}</p>
      {question.message && <p className="mt-4 text-gray-300">{question.message}</p>}
      <ul className="mt-4 space-y-2 text-gray-200">
        {question.options.map(item => <li key={item.option}>{item.option}. {item.label}</li>)}
      </ul>
      <a className="mt-8 inline-flex min-h-12 items-center rounded-lg bg-white px-4 font-semibold text-black" href={`${path}/vote`}>Add your vote</a>
      <p className="mt-6 text-sm text-gray-400"><a className="underline" href={`${path}/verify`}>Outside reviewers can check the vote log.</a></p>
      <BackToMap />
    </main>
  );
}
