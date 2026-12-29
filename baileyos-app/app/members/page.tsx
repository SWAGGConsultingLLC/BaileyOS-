import { MemberDirectory } from '@/components/members/MemberDirectory';

export const dynamic = 'force-dynamic';

export default function MembersPage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <p className="text-sm font-bold tracking-widest text-[#C9943A]">SWAGG CONSULTING · GRAND JUNCTION, CO</p>
      <h1 className="mt-2 text-3xl font-bold">Members</h1>
      <div className="mt-6">
        <MemberDirectory />
      </div>
    </main>
  );
}
