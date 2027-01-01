import type { Metadata } from 'next';
import { OasisGate } from '@/components/gate/OasisGate';
import { LAUNCH_PATH, safeNextPath } from '@/lib/gate/policy';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '18 or older',
  description: 'Confirm you are 18 or older before the Living Archive or Mission Control.',
  robots: { index: false, follow: false },
};

export default function OasisPage({ searchParams }: { searchParams?: { next?: string } }) {
  const next = safeNextPath(searchParams?.next) ?? LAUNCH_PATH;
  return <OasisGate next={next} />;
}
