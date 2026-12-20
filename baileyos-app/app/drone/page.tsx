import type { Metadata } from 'next';
import { DroneApp } from '@/components/drone/DroneApp';
import { JsonLd } from '@/components/JsonLd';
import { DRONE_DESCRIPTION, DRONE_TITLE } from '@/lib/seo/copy';
import { baileyosJsonLd } from '@/lib/seo/jsonld';
import { publicPageMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = publicPageMetadata({
  title: DRONE_TITLE,
  description: DRONE_DESCRIPTION,
  path: '/drone',
});

export default function DronePage() {
  return (
    <>
      <JsonLd data={baileyosJsonLd()} />
      <DroneApp />
    </>
  );
}
