import type { Metadata } from 'next';
import { CanonAside } from '@/components/gate/CanonAside';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Living Archive',
  description: 'The Living Archive inside the BaileyOS suite.',
  robots: { index: false, follow: false },
};

export default function LivingArchivePage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <p className="text-sm font-bold tracking-widest text-[#C9943A]">LIVING ARCHIVE</p>
      <h1 className="mt-2 text-3xl font-bold">Living Archive</h1>
      <p className="mt-4 text-lg text-gray-200">You passed the LinkedIn sign-in and the 18+ step. The archive opens here. A saved age row is not this check, and this page does not write one.</p>
      <p className="mt-6"><a className="inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="/mission-control">Mission Control</a></p>
      <p className="mt-2"><a className="inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="/launch">Back to the suite</a></p>
      <div className="mt-6"><CanonAside /></div>
    </main>
  );
}
