import { MessageInbox } from '@/components/members/MessageInbox';

export const dynamic = 'force-dynamic';

export default function MessagesPage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <p className="text-sm font-bold tracking-widest text-[#C9943A]">SWAGG CONSULTING · GRAND JUNCTION, CO</p>
      <h1 className="mt-2 text-3xl font-bold">Messages</h1>
      <div className="mt-6">
        <MessageInbox />
      </div>
    </main>
  );
}
