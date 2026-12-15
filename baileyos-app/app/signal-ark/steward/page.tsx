'use client';

import React, { useEffect, useState } from 'react';
import { StewardPanel, type LayerRow, type PanelReport } from '@/components/signal-ark/StewardPanel';
import { suiteSupabase } from '@/lib/supabaseBrowser';

export default function SignalArkStewardPage() {
  const [message, setMessage] = useState('Checking access.');
  const [report, setReport] = useState<PanelReport | null>(null);
  const [draft, setDraft] = useState<LayerRow[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const client = suiteSupabase();
    if (!client) {
      setMessage('Sign in required.');
      return;
    }
    client.auth.getSession().then(async ({ data }) => {
      const token = data.session?.access_token;
      if (!token) {
        setMessage('Sign in required.');
        return;
      }
      const res = await fetch('/api/signal-ark/steward', { headers: { authorization: `Bearer ${token}` } });
      const body = await res.json().catch(() => ({}));
      if (res.status === 403) {
        setMessage('Steward only');
        return;
      }
      if (!res.ok || !Array.isArray(body.layers) || !Array.isArray(body.inquiries)) {
        setMessage(res.status === 401 ? 'Sign in required.' : 'The panel could not be read.');
        return;
      }
      setReport(body as PanelReport);
      setDraft(body.layers.map((layer: LayerRow) => ({ id: layer.id, enabled: layer.enabled === true, reveals: String(layer.reveals || '') })));
      setMessage('');
    }).catch(() => setMessage('Sign in required.'));
  }, []);

  async function onSave() {
    const client = suiteSupabase();
    if (!client) {
      setMessage('Sign in required.');
      return;
    }
    setSaving(true);
    try {
      const { data } = await client.auth.getSession();
      const token = data.session?.access_token;
      if (!token) {
        setMessage('Sign in required.');
        return;
      }
      const res = await fetch('/api/signal-ark/steward', {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ layers: draft.map(layer => ({ id: layer.id, enabled: layer.enabled, reveals: layer.reveals })) }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.status === 403) {
        setMessage('Steward only');
        setReport(null);
        return;
      }
      if (body && typeof body.error === 'string' && !Array.isArray(body.layers)) {
        setMessage(body.error);
        return;
      }
      if (body && Array.isArray(body.layers)) {
        setReport(body as PanelReport);
        if (body.saved !== true) {
          setDraft(body.layers.map((layer: LayerRow) => ({ id: layer.id, enabled: layer.enabled === true, reveals: String(layer.reveals || '') })));
        }
        setMessage('');
        return;
      }
      setMessage('The panel could not be read.');
    } catch {
      setMessage('The panel could not be read.');
    } finally {
      setSaving(false);
    }
  }

  return <StewardPanel message={message} report={report} draft={draft} onDraft={setDraft} onSave={onSave} saving={saving} />;
}
