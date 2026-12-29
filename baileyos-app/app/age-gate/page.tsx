import type { Metadata } from 'next';
import { AgeGateApp } from '@/components/age-gate/AgeGateApp';
import { JsonLd } from '@/components/JsonLd';
import { safeNextPath } from '@/lib/gate/policy';
import { AGE_GATE_DESCRIPTION, AGE_GATE_TITLE } from '@/lib/seo/copy';
import { baileyosJsonLd } from '@/lib/seo/jsonld';
import { publicPageMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = publicPageMetadata({
  title: AGE_GATE_TITLE,
  description: AGE_GATE_DESCRIPTION,
  path: '/age-gate',
});

export default function AgeGatePage({ searchParams }: { searchParams?: { next?: string } }) {
  const nextPath = safeNextPath(searchParams?.next);
  return (
    <>
      <JsonLd data={baileyosJsonLd()} />
      <AgeGateApp nextPath={nextPath} />
    </>
  );
}
