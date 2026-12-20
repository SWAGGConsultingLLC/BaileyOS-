import type { MetadataRoute } from 'next';
import { robotsDocument } from '@/lib/seo/robots';

export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  return robotsDocument();
}
