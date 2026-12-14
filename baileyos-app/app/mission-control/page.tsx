import type { Metadata } from 'next';
import { CanonAside } from '@/components/gate/CanonAside';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Mission Control',
  description: 'Mission Control inside the BaileyOS suite.',
  robots: { index: false, follow: false },
};

export default function MissionControlPage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <p className="text-sm font-bold tracking-widest text-[#C9943A]">MISSION CONTROL</p>
      <h1 className="mt-2 text-3xl font-bold">Mission Control</h1>
      <p className="mt-4 text-lg text-gray-200">You passed the LinkedIn sign-in and the 18+ step. Mission Control is a room in the suite, from SWAGG Consulting in Grand Junction, CO.</p>
      <p className="mt-4"><a className="inline-flex min-h-12 items-center font-semibold text-white underline" href="/living-archive">Living Archive</a></p>
      <p className="mt-2"><a className="inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="/">360° Brewing</a></p>
      <p className="mt-2"><a className="inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="/launch">Back to the suite</a></p>
      <div className="mt-6"><CanonAside /></div>
    </main>
  );
}
