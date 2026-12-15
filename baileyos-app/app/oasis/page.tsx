import type { Metadata } from 'next';
import { CanonAside } from '@/components/gate/CanonAside';
import { LAUNCH_PATH, safeNextPath } from '@/lib/gate/policy';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '18 or older',
  description: 'Confirm you are 18 or older before the Living Archive or Mission Control.',
  robots: { index: false, follow: false },
};

export default function OasisPage({ searchParams }: { searchParams?: { next?: string } }) {
  const next = safeNextPath(searchParams?.next) ?? LAUNCH_PATH;
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <p className="text-sm font-bold tracking-widest text-[#C9943A]">18+</p>
      <h1 className="mt-2 text-3xl font-bold">Before the Living Archive or Mission Control</h1>
      <p className="mt-4 text-lg text-gray-200">You are signed in. Those two rooms open after you confirm you are 18 or older. This step does not save an age row.</p>
      <form className="mt-6" method="post" action="/api/gate/oasis">
        <input type="hidden" name="next" value={next} />
        <button className="inline-flex min-h-12 items-center rounded-lg bg-white px-4 font-semibold text-black" type="submit" name="confirm" value="18">I am 18 or older</button>
      </form>
      <p className="mt-6"><a className="inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="/launch">Back to the suite</a></p>
      <div className="mt-6"><CanonAside /></div>
    </main>
  );
}
