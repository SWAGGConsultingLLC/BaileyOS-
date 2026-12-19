import type { Metadata } from 'next';
import { AgeGateApp } from '@/components/age-gate/AgeGateApp';

export const metadata: Metadata = {
  title: 'Age Gate · BaileyOS',
  description: 'Age Gate OS three-axis assurance. Self-attestation is a fallback. Local Witness Log entries expire after 28 days.',
  robots: { index: false, follow: false },
};

export default function AgeGatePage() {
  return <AgeGateApp />;
}
