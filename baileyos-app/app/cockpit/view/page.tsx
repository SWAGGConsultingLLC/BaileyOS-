import type { Metadata } from 'next';
import { SampleCockpitView } from '@/components/cockpit/SampleCockpitView';

export const metadata: Metadata = {
  title: 'SAMPLE · BaileyOS Ω cockpit view',
  description: 'Sample center-origin cockpit view. The default center only. Device coordinates are not sent.',
};

export default function CockpitSampleViewPage() {
  return (
    <main className="min-h-screen bg-[#121212]">
      <SampleCockpitView />
    </main>
  );
}
