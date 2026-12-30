import { ImageResponse } from 'next/og';
import { readPublicQuestion } from '@/lib/brew/catalog';
import { QUESTION_ID, QUESTION_PROMPT } from '@/lib/brew/question001';
import { questionKey } from '@/lib/brew/questions';
import { brewLogoSrc } from '@/lib/seo/brewLogoSrc';
import { BrewOgCard, OG_SIZE } from '@/lib/seo/ogCards';
import { questionOgLine } from '@/lib/seo/share';

export const runtime = 'nodejs';
export const size = OG_SIZE;
export const contentType = 'image/png';
export const alt = '360° Brewing question share card';

async function questionPrompt(id: string): Promise<string | null> {
  if (!questionKey(id)) return null;
  if (id === QUESTION_ID) return QUESTION_PROMPT;
  try {
    const question = await readPublicQuestion(id);
    return question?.prompt ?? null;
  } catch {
    return null;
  }
}

export default async function OpenGraphImage({ params }: { params: { id: string } }) {
  const id = questionKey(params.id) ? params.id : '000';
  const prompt = await questionPrompt(params.id);
  return new ImageResponse(
    <BrewOgCard
      title={`Question #${id}`}
      line={questionOgLine(prompt)}
      logoSrc={brewLogoSrc()}
    />,
    { ...size },
  );
}
