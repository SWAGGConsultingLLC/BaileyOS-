import type { MetadataRoute } from 'next';
import { readQuestionCatalog } from '@/lib/brew/catalog';
import { questionKey } from '@/lib/brew/questions';
import { sitemapEntries } from '@/lib/seo/sitemap';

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

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return sitemapEntries(await liveBrewPaths());
}
