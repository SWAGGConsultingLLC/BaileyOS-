'use client';

import React, { useEffect, useState } from 'react';
import { suiteSupabase } from '@/lib/supabaseBrowser';
import { MEMBER_COMING_SOON, MEMBER_RETENTION_NOTE } from '@/lib/members/rules';

type Card = {
  subjectId: string;
  displayName: string;
  profileUrl: string | null;
  visible?: boolean;
};

type Home = {
  ready: boolean;
  note: string;
  retention: string;
  me: Card | null;
  members: Card[];
};

async function bearer(): Promise<string | null> {
  const client = suiteSupabase();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return data.session?.access_token ?? null;
}

export function MemberDirectory() {
  const [home, setHome] = useState<Home | null>(null);
  const [note, setNote] = useState('Reading the member list.');
  const [visible, setVisible] = useState(false);
  const [profileUrl, setProfileUrl] = useState('');
  const [confirmProfileUrl, setConfirmProfileUrl] = useState(false);
  const [saving, setSaving] = useState(false);

  async function load() {
    const token = await bearer();
    const res = await fetch('/api/members', {
      cache: 'no-store',
      credentials: 'include',
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
    const body = await res.json().catch(() => ({}));
    if (res.status === 401) {
      setNote('Sign in required.');
      setHome(null);
      return;
    }
    if (!res.ok) {
      setNote(typeof body.error === 'string' ? body.error : MEMBER_COMING_SOON);
      return;
    }
    const next: Home = {
      ready: body.ready === true,
      note: typeof body.note === 'string' ? body.note : MEMBER_COMING_SOON,
      retention: typeof body.retention === 'string' ? body.retention : MEMBER_RETENTION_NOTE,
      me: body.me ?? null,
      members: Array.isArray(body.members) ? body.members : [],
    };
    setHome(next);
    setNote(next.note);
    if (next.me) {
      setVisible(next.me.visible === true);
      setProfileUrl(next.me.profileUrl || '');
      setConfirmProfileUrl(Boolean(next.me.profileUrl));
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const token = await bearer();
      const res = await fetch('/api/members', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ visible, profileUrl, confirmProfileUrl }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.stored !== true) {
        setNote(typeof body.error === 'string' ? body.error : 'The member card could not be saved.');
        return;
      }
      await load();
      setNote('Saved. Your card stays hidden until you choose to be visible.');
    } catch {
      setNote('The member card could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <p className="text-lg text-gray-200">Signed-in members can see this list. It is not public.</p>
      {note && <p className="text-amber-100" role="status">{note}</p>}
      {home?.ready === false && (
        <section className="rounded-2xl border border-gray-800 px-4 py-4" aria-label="Coming soon">
          <p className="text-gray-200">{home.note || MEMBER_COMING_SOON}</p>
        </section>
      )}
      {home?.ready && home.me && (
        <section className="rounded-2xl border border-gray-800 px-4 py-4" aria-labelledby="my-card-title">
          <h2 id="my-card-title" className="text-xl font-semibold text-white">Your member card</h2>
          <p className="mt-2 text-lg text-white">{home.me.displayName}</p>
          <p className="mt-1 text-sm text-gray-300">This name comes from LinkedIn.</p>
          {home.me.profileUrl && (
            <p className="mt-2">
              <a className="font-semibold text-cyan-300 underline" href={home.me.profileUrl} rel="noreferrer" target="_blank">
                LinkedIn profile
              </a>
            </p>
          )}
          <form onSubmit={save} className="mt-4 space-y-3">
            <label className="flex min-h-12 items-center gap-2 text-sm text-gray-200">
              <input type="checkbox" checked={visible} onChange={event => setVisible(event.target.checked)} />
              Show me in the member list
            </label>
            <label className="block text-sm text-gray-300">
              LinkedIn profile link
              <input
                value={profileUrl}
                onChange={event => setProfileUrl(event.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-700 bg-black px-3 py-3 text-white"
                inputMode="url"
                autoComplete="url"
                placeholder="https://www.linkedin.com/in/your-name"
              />
            </label>
            <label className="flex min-h-12 items-center gap-2 text-sm text-gray-200">
              <input type="checkbox" checked={confirmProfileUrl} onChange={event => setConfirmProfileUrl(event.target.checked)} />
              I confirm this is my LinkedIn profile link
            </label>
            <button className="inline-flex min-h-12 items-center rounded-lg bg-white px-4 font-semibold text-black" type="submit" disabled={saving}>
              {saving ? 'Saving' : 'Save my card'}
            </button>
          </form>
        </section>
      )}
      {home?.ready && (
        <section aria-labelledby="member-list-title">
          <h2 id="member-list-title" className="text-xl font-semibold text-white">Members</h2>
          {home.members.length === 0 ? (
            <p className="mt-3 text-gray-300">{home.note}</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {home.members.map(member => (
                <li key={member.subjectId} className="rounded-2xl border border-gray-800 px-4 py-3">
                  <p className="text-lg font-semibold text-white">{member.displayName}</p>
                  {member.profileUrl && (
                    <a className="mt-1 flex min-h-12 items-center font-semibold text-cyan-300 underline" href={member.profileUrl} rel="noreferrer" target="_blank">
                      LinkedIn profile
                    </a>
                  )}
                  <a className="mt-1 flex min-h-12 items-center font-semibold text-cyan-300 underline" href={`/messages/${member.subjectId}`}>
                    Send a private message
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <p className="text-sm text-gray-400">{home?.retention || MEMBER_RETENTION_NOTE}</p>
      <p><a className="inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="/messages">Open messages</a></p>
      <p><a className="inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="/launch">Back to the suite</a></p>
    </div>
  );
}
