import type { Metadata } from 'next';
import { AgeGateApp } from '@/components/age-gate/AgeGateApp';
import { JsonLd } from '@/components/JsonLd';
import { safeNextPath } from '@/lib/gate/policy';
import { baileyosJsonLd } from '@/lib/seo/jsonld';
import { siteUrl } from '@/lib/seo/site';
import { ageGateShareMetadata } from '@/lib/seo/share';

export const metadata: Metadata = ageGateShareMetadata();

export default function AgeGatePage({ searchParams }: { searchParams?: { next?: string } }) {
  const nextPath = safeNextPath(searchParams?.next);
  return (
    <>
      <JsonLd data={baileyosJsonLd(siteUrl(), '/age-gate')} />
      <AgeGateApp nextPath={nextPath} />
    </>
  );
}
