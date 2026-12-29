'use client';

import React, { useState } from 'react';

export function SeatAsk({ roomName, roomPath, initialStatus }: { roomName: string; roomPath: string; initialStatus: string | null }) {
  const [status, setStatus] = useState(initialStatus);
  const [note, setNote] = useState(
    initialStatus === 'pending' ? 'Your request is with the Steward.' : '',
  );
  const [busy, setBusy] = useState(false);

  async function ask() {
    setBusy(true);
    try {
      const res = await fetch('/api/gate/seat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        cache: 'no-store',
        credentials: 'include',
        body: JSON.stringify({ room: roomPath }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok && (body.status === 'pending' || body.note === 'Your request is with the Steward.')) {
        setStatus('pending');
        setNote('Your request is with the Steward.');
        return;
      }
      if (res.ok && body.seated) {
        window.location.replace(roomPath);
        return;
      }
      setNote(typeof body.error === 'string' ? body.error : 'The request could not be sent. Please try again.');
    } catch {
      setNote('The request could not be sent. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (status === 'pending') {
    return (
      <div className="seat-ask">
        <p className="seat-confirm" role="status">Your request is with the Steward.</p>
        <p className="hero-note">Nothing opens until the Steward decides. You can leave this page and come back later.</p>
      </div>
    );
  }

  return (
    <div className="seat-ask">
      <p className="lede">You are signed in. {roomName} needs a seat from the Steward.</p>
      <p className="hero-note">Asking does not open the room, and it does not make anyone the Steward.</p>
      {status === 'held' && <p className="hero-note">The Steward held the last request. You can ask again.</p>}
      {status === 'vetoed' && <p className="hero-note">The Steward did not give a seat last time. You can ask again.</p>}
      <div className="actions">
        <button className="btn btn-primary" type="button" onClick={() => { void ask(); }} disabled={busy}>
          {busy ? 'Sending your request' : 'Ask the Steward for a seat'}
        </button>
      </div>
      {note && <p className="hero-note" role="status">{note}</p>}
    </div>
  );
}
