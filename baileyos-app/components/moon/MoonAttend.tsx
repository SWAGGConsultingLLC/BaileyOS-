'use client';

import { useState } from 'react';
import { MOON_PROGRESS_UNSAVED, MOON_SHOWED_UP, MOON_SHOWED_UP_DONE } from '@/lib/moon/copy';

export function MoonAttend({ day, already }: { day: number; already: boolean }) {
  const [done, setDone] = useState(already);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  async function mark() {
    setBusy(true);
    setNote('');
    try {
      const response = await fetch('/api/moon/attend', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ day }),
      });
      if (!response.ok) {
        setNote(MOON_PROGRESS_UNSAVED);
        return;
      }
      setDone(true);
    } catch {
      setNote(MOON_PROGRESS_UNSAVED);
    } finally {
      setBusy(false);
    }
  }

  if (done) return <p className="moon-attend-done" role="status">{MOON_SHOWED_UP_DONE}</p>;

  return (
    <div className="moon-attend">
      <button className="btn btn-primary" type="button" onClick={mark} disabled={busy}>
        {MOON_SHOWED_UP}
      </button>
      {note ? <p className="moon-note" role="status">{note}</p> : null}
    </div>
  );
}
