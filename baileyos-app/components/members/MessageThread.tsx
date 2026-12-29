'use client';

import React, { useEffect, useState } from 'react';
import { suiteSupabase } from '@/lib/supabaseBrowser';
import { MEMBER_COMING_SOON, MEMBER_RETENTION_NOTE } from '@/lib/members/rules';

type ThreadMessage = {
  id: number;
  senderId: string;
  recipientId: string;
  body: string;
  createdAt: string;
};

async function bearer(): Promise<string | null> {
  const client = suiteSupabase();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return data.session?.access_token ?? null;
}

export function MessageThread({ peerId }: { peerId: string }) {
  const [peerName, setPeerName] = useState('Member');
  const [messages, setMessages] = useState<ThreadMessage[]>([]);
  const [note, setNote] = useState('Reading this conversation.');
  const [retention, setRetention] = useState(MEMBER_RETENTION_NOTE);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [comingSoon, setComingSoon] = useState(false);

  async function load() {
    const token = await bearer();
    const res = await fetch(`/api/messages/${peerId}`, {
      cache: 'no-store',
      credentials: 'include',
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
    const body = await res.json().catch(() => ({}));
    if (res.status === 401) {
      setNote('Sign in required.');
      return;
    }
    if (res.status === 409) {
      setComingSoon(true);
      setNote(typeof body.error === 'string' ? body.error : MEMBER_COMING_SOON);
      return;
    }
    if (!res.ok) {
      setNote(typeof body.error === 'string' ? body.error : 'This conversation could not be read.');
      return;
    }
    setComingSoon(false);
    setPeerName(typeof body.peerName === 'string' ? body.peerName : 'Member');
    setRetention(typeof body.retention === 'string' ? body.retention : MEMBER_RETENTION_NOTE);
    setMessages(Array.isArray(body.messages) ? body.messages : []);
    setNote(body.messages?.length ? 'Only you and this member can read these messages.' : 'No messages yet. Write the first one.');
  }

  useEffect(() => {
    void load();
  }, [peerId]);

  async function post(payload: Record<string, unknown>) {
    setBusy(true);
    try {
      const token = await bearer();
      const res = await fetch(`/api/messages/${peerId}`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNote(typeof body.error === 'string' ? body.error : 'That did not go through.');
        return;
      }
      if (payload.action === 'block') {
        setNote('You blocked this member. They cannot send you a new message.');
        return;
      }
      if (payload.action === 'report') {
        setNote('The Steward received that one message. The rest of the conversation stays private.');
        return;
      }
      setDraft('');
      await load();
    } catch {
      setNote('That did not go through.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">{peerName}</h1>
      <p className="text-lg text-gray-200">This conversation is private to the two of you.</p>
      <p className="text-gray-200">Messages older than 28 days are removed when someone opens or sends a message. There is no overnight job.</p>
      {note && <p className="text-amber-100" role="status">{note}</p>}
      {comingSoon && (
        <section className="rounded-2xl border border-gray-800 px-4 py-4" aria-label="Coming soon">
          <p className="text-gray-200">{note || MEMBER_COMING_SOON}</p>
        </section>
      )}
      {!comingSoon && (
        <>
          <ul className="space-y-3">
            {messages.map(message => (
              <li key={message.id} className="rounded-2xl border border-gray-800 px-4 py-3">
                <p className="text-white">{message.body}</p>
                <p className="mt-1 text-sm text-gray-400">{message.createdAt}</p>
                <button
                  className="mt-2 inline-flex min-h-12 items-center font-semibold text-cyan-300 underline"
                  type="button"
                  disabled={busy}
                  onClick={() => { void post({ action: 'report', messageId: message.id }); }}
                >
                  Report this message
                </button>
              </li>
            ))}
          </ul>
          <form
            className="space-y-3"
            onSubmit={event => {
              event.preventDefault();
              void post({ body: draft });
            }}
          >
            <label className="block text-sm text-gray-300">
              Message
              <textarea
                value={draft}
                onChange={event => setDraft(event.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-700 bg-black px-3 py-3 text-white"
                rows={4}
                maxLength={1000}
              />
            </label>
            <button className="inline-flex min-h-12 items-center rounded-lg bg-white px-4 font-semibold text-black" type="submit" disabled={busy}>
              {busy ? 'Sending' : 'Send'}
            </button>
          </form>
          <button
            className="inline-flex min-h-12 items-center rounded-lg border border-gray-500 px-4 font-semibold text-white"
            type="button"
            disabled={busy}
            onClick={() => { void post({ action: 'block' }); }}
          >
            Block this member
          </button>
        </>
      )}
      <p><a className="inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="/messages">Back to messages</a></p>
    </div>
  );
}
