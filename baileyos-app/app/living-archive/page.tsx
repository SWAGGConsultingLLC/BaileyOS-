import type { Metadata } from 'next';
import { LivingArchiveRoom } from '@/components/rooms/LivingArchiveRoom';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Living Archive',
  description: 'Living Archive fish game and retention room for signed-in members.',
  robots: { index: false, follow: false },
};

export default function LivingArchivePage() {
  return <LivingArchiveRoom />;
}
