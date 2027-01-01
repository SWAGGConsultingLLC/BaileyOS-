import type { Metadata } from 'next';
import { DataNestApp } from '@/components/data-nest/DataNestApp';
import { JsonLd } from '@/components/JsonLd';
import { baileyosJsonLd } from '@/lib/seo/jsonld';
import { dataNestShareMetadata } from '@/lib/seo/share';
import { siteUrl } from '@/lib/seo/site';

export const metadata: Metadata = {
  ...dataNestShareMetadata(),
  robots: { index: true, follow: true },
};

export default function DataNestPage() {
  return (
    <>
      <JsonLd data={baileyosJsonLd(siteUrl(), '/data-nest')} />
      <DataNestApp />
    </>
  );
}
