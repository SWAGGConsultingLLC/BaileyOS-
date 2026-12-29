'use client';

import React, { useEffect, useState } from 'react';
import { suiteSupabase } from '@/lib/supabaseBrowser';
import { MEMBER_COMING_SOON, MEMBER_RETENTION_NOTE } from '@/lib/members/rules';

type Conversation = {
  peerId: string;
  displayName: string;
  lastBody: string;
  lastAt: string;
};

async function bearer(): Promise<string | null> {
  const client = suiteSupabase();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return data.session?.access_token ?? null;
}

export function MessageInbox() {
  const [ready, setReady] = useState<boolean | null>(null);
  const [note, setNote] = useState('Reading your messages.');
  const [retention, setRetention] = useState(MEMBER_RETENTION_NOTE);
  const [conversations, setConversations] = useState<Conversation[]>([]);

  useEffect(() => {
    void (async () => {
      const token = await bearer();
      const res = await fetch('/api/messages', {
        cache: 'no-store',
        credentials: 'include',
        headers: token ? { authorization: `Bearer ${token}` } : {},
      });
      const body = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setNote('Sign in required.');
        return;
      }
      if (!res.ok) {
        setNote(typeof body.error === 'string' ? body.error : MEMBER_COMING_SOON);
        setReady(false);
        return;
      }
      setReady(body.ready === true);
      setNote(typeof body.note === 'string' ? body.note : MEMBER_COMING_SOON);
      setRetention(typeof body.retention === 'string' ? body.retention : MEMBER_RETENTION_NOTE);
      setConversations(Array.isArray(body.conversations) ? body.conversations : []);
    })();
  }, []);

  return (
    <div className="space-y-6">
      <p className="text-lg text-gray-200">Only you and the other person can read a conversation. The Steward does not read member messages.</p>
      <p className="text-gray-200">Messages older than 28 days are removed when someone opens or sends a message. There is no overnight job.</p>
      {note && <p className="text-amber-100" role="status">{note}</p>}
      {ready === false && (
        <section className="rounded-2xl border border-gray-800 px-4 py-4" aria-label="Coming soon">
          <p className="text-gray-200">{note || MEMBER_COMING_SOON}</p>
        </section>
      )}
      {ready && conversations.length > 0 && (
        <ul className="space-y-3">
          {conversations.map(item => (
            <li key={item.peerId}>
              <a className="block rounded-2xl border border-gray-800 px-4 py-3 hover:border-gray-600" href={`/messages/${item.peerId}`}>
                <span className="block text-lg font-semibold text-white">{item.displayName}</span>
                <span className="mt-1 block text-sm text-gray-300">{item.lastBody}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-gray-400">{retention}</p>
      <p><a className="inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="/members">Back to members</a></p>
      <p><a className="inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="/launch">Back to the suite</a></p>
    </div>
  );
}
