/**
 * Pages that GitHub Pages stopped serving after the Pages lock.
 * Content is the pre-lock repository copy, with em dashes removed.
 */

export const RESTORED_PAGE_PATHS = [
  '/README.md',
  '/docs/AG-ISOLATION-001.md',
  '/docs/one-roof/ENTER-DOMAIN.md',
  '/docs/one-roof/PAGES-LOCK.md',
  '/supabase/schema.sql',
  '/mission-control/README.md',
] as const;

export type RestoredPagePath = (typeof RESTORED_PAGE_PATHS)[number];

export const RESTORED_PAGE_FILES: Record<RestoredPagePath, string> = {
  '/README.md': 'README.md',
  '/docs/AG-ISOLATION-001.md': 'docs/AG-ISOLATION-001.md',
  '/docs/one-roof/ENTER-DOMAIN.md': 'docs/one-roof/ENTER-DOMAIN.md',
  '/docs/one-roof/PAGES-LOCK.md': 'docs/one-roof/PAGES-LOCK.md',
  '/supabase/schema.sql': 'supabase/schema.sql',
  '/mission-control/README.md': 'mission-control/README.md',
};

export const RESTORED_PAGE_TITLES: Record<RestoredPagePath, string> = {
  '/README.md': 'BaileyOS README',
  '/docs/AG-ISOLATION-001.md': 'AG-ISOLATION-001',
  '/docs/one-roof/ENTER-DOMAIN.md': 'Prepare enter.swaggconsulting.com',
  '/docs/one-roof/PAGES-LOCK.md': 'GitHub Pages lock proposal',
  '/supabase/schema.sql': 'Canon reading log schema',
  '/mission-control/README.md': 'Mission Control README',
};

export function normalizeRestoredPath(pathname: string): string {
  if (!pathname.startsWith('/')) return '/';
  if (pathname.length > 1 && pathname.endsWith('/')) return pathname.slice(0, -1);
  return pathname;
}

export function isRestoredPage(pathname: string): pathname is RestoredPagePath {
  const path = normalizeRestoredPath(pathname);
  return (RESTORED_PAGE_PATHS as readonly string[]).includes(path);
}

export function restoredPageFromDocsSlug(slug: string[] | undefined): RestoredPagePath | null {
  if (!slug || slug.length === 0) return null;
  const path = `/docs/${slug.join('/')}`;
  return isRestoredPage(path) ? path : null;
}
