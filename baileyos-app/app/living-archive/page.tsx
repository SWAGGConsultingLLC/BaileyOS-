import type { Metadata } from 'next';
import { LivingArchiveRoom } from '@/components/rooms/LivingArchiveRoom';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Living Archive',
  description: 'Read-only retention and cycle room for the BaileyOS suite.',
  robots: { index: false, follow: false },
};

export default function LivingArchivePage() {
  return <LivingArchiveRoom />;
}
