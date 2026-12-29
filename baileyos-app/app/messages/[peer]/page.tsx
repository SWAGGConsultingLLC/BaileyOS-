import { MessageThread } from '@/components/members/MessageThread';

export const dynamic = 'force-dynamic';

export default function MessageThreadPage({ params }: { params: { peer: string } }) {
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <p className="text-sm font-bold tracking-widest text-[#C9943A]">SWAGG CONSULTING · GRAND JUNCTION, CO</p>
      <div className="mt-6">
        <MessageThread peerId={params.peer} />
      </div>
    </main>
  );
}
