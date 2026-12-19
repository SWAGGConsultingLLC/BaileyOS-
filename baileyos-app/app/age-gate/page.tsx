import type { Metadata } from 'next';
import { AgeGateApp } from '@/components/age-gate/AgeGateApp';

export const metadata: Metadata = {
  title: 'Age Gate · BaileyOS',
  description: 'On-device age threshold check. Birth year stays in the browser. Local state expires after 28 days.',
  robots: { index: false, follow: false },
};

export default function AgeGatePage() {
  return <AgeGateApp />;
}
