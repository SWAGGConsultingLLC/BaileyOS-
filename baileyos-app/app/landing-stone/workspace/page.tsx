'use client';

import React, { useEffect, useState } from 'react';
import { WorkspaceView, type NestFeedView, type WorkspaceDeck } from '@/components/landing-stone/WorkspaceView';
import type { HandoverFields } from '@/lib/landing-stone/handover';
import { memberFrame } from '@/lib/landing-stone/memberFrame';
import { nestFeedCoverage } from '@/lib/landing-stone/privateNest';
import { suiteSupabase } from '@/lib/supabaseBrowser';

export default function WorkspacePage() {
  const [deck, setDeck] = useState<WorkspaceDeck | null>(null);
  const [note, setNote] = useState('Reading the shared Landing Stone state.');
  const [handoverNote, setHandoverNote] = useState('');
  const [savingHandover, setSavingHandover] = useState(false);
  const [savingPrivate, setSavingPrivate] = useState(false);
  const [privateNote, setPrivateNote] = useState('');
  const [savingNest, setSavingNest] = useState(false);
  const [nestNote, setNestNote] = useState('');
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
    if (body.steward !== true && bearer) {
      const frame = body.frame && typeof body.frame.lat === 'number' && typeof body.frame.lon === 'number'
        ? body.frame
        : memberFrame(body.nest?.place || null);
      body.frame = frame;
      body.location = frame.label;
      const feeds = await fetch('/api/data-nest/feeds', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${bearer}` },
        body: JSON.stringify({ lat: frame.lat, lon: frame.lon, radiusKm: 80 }),
      });
      const live = await feeds.json().catch(() => ({}));
      if (feeds.ok && Array.isArray(live.items)) {
        const coverage = nestFeedCoverage({ label: frame.label, lat: frame.lat, lon: frame.lon });
        const visible = live.items.filter((item: NestFeedView) => coverage.allow(item));
        body.nest = {
          ...body.nest,
          feeds: visible.map((item: NestFeedView) => ({
            id: item.id,
            layer: item.layer,
            title: item.title,
            summary: item.summary,
            sourceName: item.sourceName,
            sourceUrl: item.sourceUrl,
            issuedAt: item.issuedAt,
          })),
          fetchedAt: typeof live.fetchedAt === 'string' ? live.fetchedAt : null,
          feedNote: coverage.notes.join(' '),
        };
      } else {
        body.nest = { ...body.nest, feeds: [], fetchedAt: null, feedNote: 'Live feeds did not answer. No sample rows are shown.' };
      }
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

  async function findNestPlace(query: string) {
    const res = await fetch('/api/data-nest/place', {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ query }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || typeof body.lat !== 'number' || typeof body.lon !== 'number') {
      return { error: typeof body.error === 'string' ? body.error : 'That place could not be found.' };
    }
    return {
      label: typeof body.label === 'string' && body.label.trim() ? body.label.trim() : query.trim(),
      lat: body.lat,
      lon: body.lon,
    };
  }

  async function saveNestPlace(place: { label: string; lat: number; lon: number }) {
    setSavingNest(true);
    setNestNote('Saving your Data Nest place.');
    try {
      const res = await fetch('/api/landing-stone/workspace', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ action: 'save_private_nest_place', ...place }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.stored !== true) {
        setNestNote(typeof body.error === 'string' ? body.error : 'The place was not saved.');
        return;
      }
      setNestNote('Your place is saved in your Data Nest.');
      await load(token);
    } catch {
      setNestNote('The place was not saved.');
    } finally {
      setSavingNest(false);
    }
  }

  async function clearNestPlace() {
    setSavingNest(true);
    setNestNote('Removing your Data Nest place.');
    try {
      const res = await fetch('/api/landing-stone/workspace', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ action: 'clear_private_nest_place' }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.stored !== true) {
        setNestNote(typeof body.error === 'string' ? body.error : 'The place was not removed.');
        return;
      }
      setNestNote('Your place was removed from your Data Nest.');
      await load(token);
    } catch {
      setNestNote('The place was not removed.');
    } finally {
      setSavingNest(false);
    }
  }

  async function unpinNestFeed(pinId: number) {
    setSavingNest(true);
    setNestNote('Removing that pin.');
    try {
      const res = await fetch('/api/landing-stone/workspace', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ action: 'unpin_private_nest_feed', pinId }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.stored !== true) {
        setNestNote(typeof body.error === 'string' ? body.error : 'The pin was not removed.');
        return;
      }
      setNestNote('Pin removed from your Data Nest.');
      await load(token);
    } catch {
      setNestNote('The pin was not removed.');
    } finally {
      setSavingNest(false);
    }
  }

  async function pinNestFeed(feed: NestFeedView) {
    setSavingNest(true);
    setNestNote('Pinning to your Data Nest.');
    try {
      const res = await fetch('/api/landing-stone/workspace', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          action: 'pin_private_nest_feed',
          feedId: feed.id,
          title: feed.title,
          sourceName: feed.sourceName,
          sourceUrl: feed.sourceUrl,
          issuedAt: feed.issuedAt,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.stored !== true) {
        setNestNote(typeof body.error === 'string' ? body.error : 'The pin was not saved.');
        return;
      }
      setNestNote('Pinned to your Data Nest.');
      await load(token);
    } catch {
      setNestNote('The pin was not saved.');
    } finally {
      setSavingNest(false);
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
      onSaveNestPlace={saveNestPlace}
      onClearNestPlace={clearNestPlace}
      onPinNestFeed={pinNestFeed}
      onUnpinNestFeed={unpinNestFeed}
      onFindNestPlace={findNestPlace}
      savingNest={savingNest}
      nestNote={nestNote}
    />
  );
}
