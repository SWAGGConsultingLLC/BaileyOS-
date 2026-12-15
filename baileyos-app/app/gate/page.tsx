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
  const session = token ? await readSuiteSession(token) : null;
  if (session) redirect(next);
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <p className="text-sm font-bold tracking-widest text-[#C9943A]">SWAGG CONSULTING · GRAND JUNCTION, CO</p>
      <h1 className="mt-2 text-3xl font-bold">Enter BaileyOS</h1>
      <p className="mt-3 text-lg text-gray-200">One sign-in covers the suite. The 81 Canon stays open beside it.</p>
      <GateSignIn nextPath={next} />
    </main>
  );
}
