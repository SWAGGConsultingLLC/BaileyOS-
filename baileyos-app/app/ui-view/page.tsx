import type { Metadata } from 'next';
import { UiViewApp } from '@/components/ui-view/UiViewApp';

export const metadata: Metadata = {
  title: 'ui.view · BaileyOS',
  description: '3D compass cockpit framed on the signed-in member place. Live hexes, localized search, and telemetry only.',
  robots: { index: false, follow: false },
};

export default function UiViewPage() {
  return <UiViewApp />;
}
