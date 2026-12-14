import type { Metadata } from 'next';
import { CanonAside } from '@/components/gate/CanonAside';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Signal Ark',
  description: 'Signal Ark inside the BaileyOS suite.',
  robots: { index: false, follow: false },
};

export default function SignalArkPage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <p className="text-sm font-bold tracking-widest text-[#C9943A]">SIGNAL ARK</p>
      <h1 className="mt-2 text-3xl font-bold">Signal Ark</h1>
      <p className="mt-4 text-lg text-gray-200">Signals for the suite live here, after the LinkedIn sign-in. Beneficiary records stay on their own sign-in. This page does not grant steward.</p>
      <p className="mt-6"><a className="inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="/launch">Back to the suite</a></p>
      <div className="mt-6"><CanonAside /></div>
    </main>
  );
}
