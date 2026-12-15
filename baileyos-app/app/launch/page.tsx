import type { Metadata } from 'next';
import { SuiteLauncher } from '@/components/gate/SuiteLauncher';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'BaileyOS',
  description: 'The BaileyOS suite after sign-in.',
  robots: { index: false, follow: false },
};

export default function LaunchPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <p className="text-sm font-bold tracking-widest text-[#C9943A]">SWAGG CONSULTING · GRAND JUNCTION, CO</p>
      <div className="mt-4">
        <SuiteLauncher />
      </div>
    </main>
  );
}
