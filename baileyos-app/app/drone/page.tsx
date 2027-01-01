import type { Metadata } from 'next';
import { DroneApp } from '@/components/drone/DroneApp';
import { JsonLd } from '@/components/JsonLd';
import { baileyosJsonLd } from '@/lib/seo/jsonld';
import { droneShareMetadata } from '@/lib/seo/share';

export const metadata: Metadata = droneShareMetadata();

export default function DronePage() {
  return (
    <>
      <JsonLd data={baileyosJsonLd()} />
      <DroneApp />
    </>
  );
}
