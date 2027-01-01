import type { Metadata } from 'next';
import { NestApp } from '@/components/nest/NestApp';
import { JsonLd } from '@/components/JsonLd';
import { NEST_DESCRIPTION, NEST_TITLE } from '@/lib/seo/copy';
import { baileyosJsonLd } from '@/lib/seo/jsonld';
import { publicPageMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = publicPageMetadata({
  title: NEST_TITLE,
  description: NEST_DESCRIPTION,
  path: '/nest',
});

export default function NestPage() {
  return (
    <>
      <JsonLd data={baileyosJsonLd()} />
      <NestApp />
    </>
  );
}
