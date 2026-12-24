import type { Metadata } from 'next';
import { MissionControlRoom } from '@/components/rooms/MissionControlRoom';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Mission Control',
  description: 'Operational command room for the BaileyOS corridor.',
  robots: { index: false, follow: false },
};

export default function MissionControlPage() {
  return <MissionControlRoom />;
}
