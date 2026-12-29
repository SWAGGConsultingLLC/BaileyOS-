import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { GateSignIn } from '@/components/gate/GateSignIn';
import { LAUNCH_PATH, SUITE_COOKIE, safeNextPath } from '@/lib/gate/policy';
import { readSuiteSession } from '@/lib/gate/session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Enter BaileyOS',
  description: 'Sign in with LinkedIn to enter the BaileyOS suite. The 81 Canon stays free to read.',
  robots: { index: false, follow: false },
};

export default async function GatePage({ searchParams }: { searchParams?: { next?: string } }) {
  const next = safeNextPath(searchParams?.next) ?? LAUNCH_PATH;
  const token = cookies().get(SUITE_COOKIE)?.value ?? '';
  const marker = cookies().get('baileyos_suite_signin')?.value ?? '';
  const session = token ? await readSuiteSession(token, marker) : null;
  if (session) redirect(next);
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <p className="text-sm font-bold tracking-widest text-[#C9943A]">SWAGG CONSULTING · GRAND JUNCTION, CO</p>
      <h1 className="mt-2 text-3xl font-bold">Enter BaileyOS</h1>
      <p className="mt-3 text-lg text-gray-200">One sign-in covers the suite. The 81 Canon stays open beside it.</p>
      <section className="mt-6 rounded-2xl border border-[#C9943A]/50 p-4" aria-labelledby="gate-authority">
        <h2 id="gate-authority" className="text-sm font-bold tracking-widest text-[#C9943A]">STEWARD AUTHORITY · SAMPLE · PENDING</h2>
        <p className="mt-2 text-sm text-gray-200">
          Deuteronomy 6:9 (KJV): &quot;And thou shalt write them upon the posts of thy house, and on thy gates.&quot;
        </p>
        <p className="mt-3 text-xs font-bold tracking-widest text-[#C9943A]">Watch at the door</p>
        <ul className="mt-2 space-y-1 text-xs text-gray-300">
          <li>Romans 8:28: &quot;And we know that all things work together for good to them that love God, to them who are the called according to his purpose.&quot;</li>
          <li>Ezekiel 33:6: &quot;But if the watchman see the sword come, and blow not the trumpet, and the people be not warned ... his blood will I require at the watchman’s hand.&quot;</li>
          <li>Psalm 81:3: &quot;Blow up the trumpet in the new moon, in the time appointed, on our solemn feast day.&quot;</li>
          <li>Jude 1:4: &quot;For there are certain men crept in unawares ...&quot;</li>
        </ul>
        <ol className="mt-3 list-none space-y-1 p-0 text-sm text-gray-300">
          <li>1. The AI teaches nothing hidden.</li>
          <li>2. Every source is shown.</li>
          <li>3. Nothing moves up a tier or goes public without the Steward&apos;s say.</li>
          <li>4. No automatic consensus.</li>
          <li>5. Humans hold judgment; the Steward decides.</li>
        </ol>
      </section>
      <GateSignIn nextPath={next} />
    </main>
  );
}
