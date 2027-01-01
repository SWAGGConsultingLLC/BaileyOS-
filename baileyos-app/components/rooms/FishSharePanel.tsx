'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  FISH_SHARE_COPY_NOTE,
  FISH_SHARE_PREVIEW_LABEL,
  FISH_SHARE_TITLE,
  buildFishShareMessage,
  defaultFishShareText,
  fishShareTargets,
  fishShareUrl,
  shouldUseNativeFishShare,
} from '@/lib/rooms/fishShare';

const GOLD_SHARE = 'inline-flex min-h-12 min-w-12 items-center justify-center rounded px-4 font-semibold text-[#050810] bg-[#C9943A] border-2 border-[#C9943A] shadow-[0_0_10px_#C9943A,0_0_24px_rgba(201,148,58,0.35)]';

export function FishSharePanel({
  bestRound,
  score,
  badges,
  member = false,
  panelId = 'fish-share',
}: {
  bestRound: number;
  score: number;
  badges: readonly string[];
  member?: boolean;
  panelId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [edited, setEdited] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [origin, setOrigin] = useState('https://baileyos-app.vercel.app');
  const [phone, setPhone] = useState(false);
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
    setPhone(window.matchMedia('(max-width: 768px)').matches);
    setCanShare(typeof navigator.share === 'function');
  }, []);

  const url = fishShareUrl(origin);
  const message = buildFishShareMessage({ bestRound, score, badges, member, url, edited });
  const targets = useMemo(() => fishShareTargets(url, FISH_SHARE_TITLE, message), [url, message]);
  const native = shouldUseNativeFishShare({ phone, canShare });

  function openPanel() {
    setEdited(null);
    setStatus('');
    setOpen(true);
  }

  function nativeShare() {
    if (typeof navigator.share !== 'function') return;
    navigator.share({ title: FISH_SHARE_TITLE, text: message, url }).then(() => {
      setStatus('Shared.');
    }).catch(() => {
      setStatus('Share sheet closed.');
    });
  }

  function copyResultForLinkedIn() {
    const text = message;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        void navigator.clipboard.writeText(text);
      }
    } catch {
      /* LinkedIn still opens with the page link */
    }
    setStatus(`Opening LinkedIn... ${FISH_SHARE_COPY_NOTE}`);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setStatus('Link copied.');
    } catch {
      setStatus(url);
    }
  }

  return (
    <div className="mt-4" id={panelId}>
      <button
        type="button"
        className={GOLD_SHARE}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : openPanel())}
      >
        Share
      </button>
      {open ? (
        <div
          className="mt-3 rounded-2xl border border-[#C9943A]/50 bg-[#120e08] p-4"
          role="dialog"
          aria-labelledby={`${panelId}-title`}
        >
          <h3 id={`${panelId}-title`} className="text-lg font-semibold text-white">Share Signal Fish</h3>
          <p className="mt-2 text-sm text-gray-300">
            {member
              ? 'The default text names your verified round, score, and latest badge. Links sit at the bottom. Your name is included only if you type it.'
              : 'The default text names the round from this game. Links sit at the bottom. Your name is included only if you type it.'}
          </p>
          <label className="mt-3 block text-sm text-[#f2e2c4]" htmlFor={`${panelId}-preview`}>
            {FISH_SHARE_PREVIEW_LABEL}
          </label>
          <textarea
            id={`${panelId}-preview`}
            className="mt-2 min-h-52 w-full rounded border border-[#C9943A]/40 bg-black px-3 py-2 text-sm text-[#f2e2c4]"
            value={edited ?? defaultFishShareText({ bestRound, score, badges, member }, url)}
            onChange={event => setEdited(event.target.value)}
          />
          <p className="mt-2 text-sm text-gray-300">
            LinkedIn shares the page link. The result text is copied so you can paste it into the post.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {native ? (
              <button type="button" className={GOLD_SHARE} onClick={nativeShare}>
                Share sheet
              </button>
            ) : null}
            <a className="inline-flex min-h-12 items-center rounded border border-[#C9943A]/60 px-3 text-sm text-[#f2e2c4]" href={targets.linkedin} target="_blank" rel="noopener noreferrer" onClick={copyResultForLinkedIn}>LinkedIn</a>
            <a className="inline-flex min-h-12 items-center rounded border border-[#C9943A]/60 px-3 text-sm text-[#f2e2c4]" href={targets.x} target="_blank" rel="noopener noreferrer">X</a>
            <a className="inline-flex min-h-12 items-center rounded border border-[#C9943A]/60 px-3 text-sm text-[#f2e2c4]" href={targets.facebook} target="_blank" rel="noopener noreferrer">Facebook</a>
            <a className="inline-flex min-h-12 items-center rounded border border-[#C9943A]/60 px-3 text-sm text-[#f2e2c4]" href={targets.reddit} target="_blank" rel="noopener noreferrer">Reddit</a>
            <a className="inline-flex min-h-12 items-center rounded border border-[#C9943A]/60 px-3 text-sm text-[#f2e2c4]" href={targets.email}>Email</a>
            <button type="button" className="inline-flex min-h-12 items-center rounded border border-[#C9943A]/60 px-3 text-sm text-[#f2e2c4]" onClick={() => void copyLink()}>
              Copy link
            </button>
            <button type="button" className="inline-flex min-h-12 items-center rounded border border-[#C9943A]/60 px-3 text-sm text-[#f2e2c4]" onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
          <p className="mt-2 text-sm text-[#C9943A]" role="status">{status}</p>
        </div>
      ) : null}
    </div>
  );
}
