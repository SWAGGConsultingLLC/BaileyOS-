import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { JsonLd } from '@/components/JsonLd';
import MapHome from '@/components/MapHome';
import { mapSocialMetadata } from '@/lib/mapPreview';
import { baileyosJsonLd } from '@/lib/seo/jsonld';
import { siteUrl } from '@/lib/seo/site';
import { linkedInUnavailableNotice } from '@/lib/suite/linkedInNotice';

export async function generateMetadata(): Promise<Metadata> {
  const request = headers();
  return mapSocialMetadata({
    host: request.get('x-forwarded-host') ?? request.get('host'),
    path: '/',
  });
}

export default function Page() {
  return (
    <>
      <JsonLd data={baileyosJsonLd(siteUrl())} />
      <MapHome linkedInUnavailableNotice={linkedInUnavailableNotice()} />
    </>
  );
}
