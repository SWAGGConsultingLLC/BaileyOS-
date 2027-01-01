import { readQuestionCatalog } from '@/lib/brew/catalog';
import { questionKey } from '@/lib/brew/questions';
import { sitemapXml } from '@/lib/seo/sitemap';

export const dynamic = 'force-dynamic';

async function liveBrewPaths(): Promise<string[]> {
  try {
    const catalog = await readQuestionCatalog();
    return catalog.questions
      .map(question => question.id)
      .filter(questionKey)
      .map(id => `/brew/q/${id}`);
  } catch {
    return [];
  }
}

export async function GET() {
  const xml = sitemapXml(await liveBrewPaths());
  return new Response(xml, {
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}
