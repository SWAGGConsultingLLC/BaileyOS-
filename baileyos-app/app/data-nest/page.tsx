import type { Metadata } from 'next';
import { DataNestApp } from '@/components/data-nest/DataNestApp';
import { dataNestShareMetadata } from '@/lib/seo/share';

export const metadata: Metadata = {
  ...dataNestShareMetadata(),
  robots: { index: true, follow: true },
};

export default function DataNestPage() {
  return <DataNestApp />;
}
