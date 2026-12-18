import { BrewLogo } from '@/components/BrewLogo';
import { readActiveBrewQuestion } from '@/lib/brew/catalog';
import { BREWING_PLACE_LINE, QUESTION_PROMPT } from '@/lib/brew/question001';
import { questionPath } from '@/lib/brew/questions';

export const dynamic = 'force-dynamic';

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
    <main className="mx-auto max-w-xl px-4 py-10">
      <BrewLogo />
      <h1 className="mt-2 text-3xl font-bold">Welcome</h1>
      <p className="mt-4 text-lg text-gray-200">{BREWING_PLACE_LINE}</p>
      <h2 className="mt-6 text-xl font-semibold text-white">Question #{id}</h2>
      <p className="mt-3 text-lg text-gray-200">{prompt}</p>
      <a className="mt-6 inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href={questionPath(id)}>
        {id === '001' ? 'Question #001' : `Open Question #${id}`}
      </a>
      {id !== '001' && (
        <a className="mt-3 inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="/brew/q/001">Question #001 archive</a>
      )}
      <a className="mt-8 inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="/">Back to the map</a>
    </main>
  );
}
