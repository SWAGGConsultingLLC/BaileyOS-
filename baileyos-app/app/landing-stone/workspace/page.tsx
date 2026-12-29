'use client';

import React, { useEffect, useState } from 'react';
import { WorkspaceView, type WorkspaceDeck } from '@/components/landing-stone/WorkspaceView';
import type { HandoverFields } from '@/lib/landing-stone/handover';
import { suiteSupabase } from '@/lib/supabaseBrowser';

export default function WorkspacePage() {
  const [deck, setDeck] = useState<WorkspaceDeck | null>(null);
  const [note, setNote] = useState('Reading the shared Landing Stone state.');
  const [handoverNote, setHandoverNote] = useState('');
  const [savingHandover, setSavingHandover] = useState(false);
  const [savingPrivate, setSavingPrivate] = useState(false);
  const [privateNote, setPrivateNote] = useState('');
  const [token, setToken] = useState('');

  async function load(bearer = token) {
    const res = await fetch('/api/landing-stone/workspace', {
      cache: 'no-store',
      credentials: 'include',
      headers: bearer ? { authorization: `Bearer ${bearer}` } : {},
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setDeck(null);
      setNote(res.status === 401 ? 'Sign-in required.' : 'The workspace could not be read.');
      return;
    }
    setDeck(body);
    setNote(typeof body.note === 'string' ? body.note : 'Sign-in does not activate the Landing Stone, mark consensus, or authorize a live write.');
  }

  useEffect(() => {
    const client = suiteSupabase();
    if (!client) {
      load('');
      return;
    }
    client.auth.getSession().then(({ data }) => {
      const next = data.session?.access_token || '';
      setToken(next);
      load(next);
    }).catch(() => load(''));
  }, []);

  async function stewardAct(act: string) {
    setNote('Checking steward access. This workspace does not write.');
    const res = await fetch('/api/landing-stone/workspace', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ act }),
    });
    const body = await res.json().catch(() => ({}));
    setNote(typeof body.error === 'string' ? body.error : 'The steward act was not stored.');
  }

  async function saveHandover(fields: HandoverFields) {
    setSavingHandover(true);
    setHandoverNote('Checking steward access.');
    try {
      const res = await fetch('/api/landing-stone/workspace', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ action: 'save_handover', ...fields }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.stored !== true) {
        setHandoverNote(typeof body.error === 'string' ? body.error : 'The handover was not saved.');
        return;
      }
      setHandoverNote('Handover saved.');
      await load(token);
    } catch {
      setHandoverNote('The handover was not saved.');
    } finally {
      setSavingHandover(false);
    }
  }

  async function savePrivateItem(fields: { title: string; body: string }) {
    setSavingPrivate(true);
    setPrivateNote('Saving to your space.');
    try {
      const res = await fetch('/api/landing-stone/workspace', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ action: 'save_private_item', ...fields }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.stored !== true) {
        setPrivateNote(typeof body.error === 'string' ? body.error : 'The note was not saved.');
        return;
      }
      setPrivateNote('Saved to your private space.');
      await load(token);
    } catch {
      setPrivateNote('The note was not saved.');
    } finally {
      setSavingPrivate(false);
    }
  }

  return (
    <WorkspaceView
      deck={deck}
      note={note}
      handoverNote={handoverNote}
      savingHandover={savingHandover}
      onStewardAct={stewardAct}
      onSaveHandover={saveHandover}
      onSavePrivateItem={savePrivateItem}
      savingPrivate={savingPrivate}
      privateNote={privateNote}
    />
  );
}
