'use client';

import React, { useEffect, useRef, useState } from 'react';
import { FishSharePanel } from '@/components/rooms/FishSharePanel';
import {
  EMPTY_FISH_PROGRESS,
  FISH_COLORS,
  FISH_DRAW_SCALE,
  FISH_FLASH_MS,
  FISH_GLOW_SCALE,
  FISH_HOW_TO_PLAY,
  FISH_INTELLIGENCE_BADGES,
  FISH_PROGRESS_BADGES,
  FISH_SIGN_IN_NOTE,
  PRIZE_NOTE,
  badgesForRound,
  fishHitRadius,
  forgetLocalFishProgress,
  nextSequenceStep,
  orbitSpeed,
  playableFishForRound,
  pointsForRound,
  tapCounterLabel,
  visualUnlocks,
  type FishProgress,
} from '@/lib/rooms/fishGame';

type Fish = {
  id: number;
  label: string;
  color: readonly [number, number, number];
  orbitAngle: number;
  hooked: boolean;
  dir: number;
  glowing: boolean;
  glowUntil: number;
  trail: Array<{ x: number; y: number }>;
  px: number;
  py: number;
};

function makeFish(): Fish[] {
  return [
    { id: 0, label: FISH_COLORS.blue.label, color: FISH_COLORS.blue.rgb, orbitAngle: Math.PI * 1.25, hooked: false, dir: 1, glowing: false, glowUntil: 0, trail: [], px: 0, py: 0 },
    { id: 1, label: FISH_COLORS.gold.label, color: FISH_COLORS.gold.rgb, orbitAngle: Math.PI * 0.75, hooked: true, dir: -1, glowing: false, glowUntil: 0, trail: [], px: 0, py: 0 },
    { id: 2, label: FISH_COLORS.purple.label, color: FISH_COLORS.purple.rgb, orbitAngle: Math.PI * 1.75, hooked: true, dir: 1, glowing: false, glowUntil: 0, trail: [], px: 0, py: 0 },
    { id: 3, label: FISH_COLORS.green.label, color: FISH_COLORS.green.rgb, orbitAngle: Math.PI * 0.25, hooked: false, dir: -1, glowing: false, glowUntil: 0, trail: [], px: 0, py: 0 },
  ];
}

function colorName(id: number): string {
  if (id === 0) return 'Blue';
  if (id === 1) return 'Gold';
  if (id === 2) return 'Purple';
  return 'Green';
}

export function LivingArchiveFishGame({ signInNext = '/fish' }: { signInNext?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fishRef = useRef<Fish[]>(makeFish());
  const playRef = useRef({
    sequence: [] as number[],
    input: [] as number[],
    accepting: false,
    showing: false,
    badges: [] as string[],
  });
  const [progress, setProgress] = useState<FishProgress>(EMPTY_FISH_PROGRESS);
  const progressRef = useRef<FishProgress>(EMPTY_FISH_PROGRESS);
  const signedInRef = useRef(false);
  const sessionIdRef = useRef<string | null>(null);
  const visitBestRef = useRef(0);
  const [signedIn, setSignedIn] = useState(false);
  const [round, setRound] = useState(0);
  const [tapCount, setTapCount] = useState(0);
  const [sequenceLength, setSequenceLength] = useState(0);
  const [accepting, setAccepting] = useState(false);
  const [status, setStatus] = useState('Tap Start, watch the fish, then repeat the growing sequence.');
  const [busy, setBusy] = useState(false);

  function remember(next: FishProgress) {
    progressRef.current = next;
    setProgress(next);
    playRef.current.badges = next.badges;
  }

  useEffect(() => {
    let cancelled = false;
    forgetLocalFishProgress();
    remember({ ...EMPTY_FISH_PROGRESS });

    fetch('/api/living-archive/progress', { cache: 'no-store', credentials: 'include' })
      .then(async res => {
        if (!res.ok) return;
        const body = await res.json() as FishProgress;
        if (cancelled || !body || typeof body.score !== 'number') return;
        signedInRef.current = true;
        setSignedIn(true);
        remember(body);
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    playRef.current.badges = progress.badges;
  }, [progress.badges]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let gearAngle = 0;
    let raf = 0;

    const resize = () => {
      const size = Math.min(window.innerWidth - 24, 560);
      canvas.width = size;
      canvas.height = size;
    };
    resize();
    window.addEventListener('resize', resize);

    const drawFish = (col: readonly [number, number, number], size: number, hooked: boolean, glowing: boolean) => {
      const boost = glowing ? 3 : 0;
      ctx.lineJoin = 'round';
      for (let g = 3; g >= 0; g -= 1) {
        ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${(18 + g * 28 + boost * 22) / 255})`;
        ctx.lineWidth = 1.4 + g * 1.6 + boost;
        fishShape(size);
      }
      ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${glowing ? 1 : 0.85})`;
      ctx.lineWidth = 2 + boost * 0.6;
      fishShape(size);
      ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},0.95)`;
      ctx.beginPath();
      ctx.arc(size * 0.3, -size * 0.08, glowing ? 3.4 : 2.2, 0, Math.PI * 2);
      ctx.fill();
      if (hooked) {
        ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},0.6)`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(size * 0.1, -size * 0.15);
        ctx.lineTo(size * 0.22, -size * 0.32);
        ctx.arc(size * 0.22, -size * 0.44, size * 0.12, Math.PI / 2, Math.PI + Math.PI / 2);
        ctx.stroke();
      }
    };

    const fishShape = (s: number) => {
      ctx.beginPath();
      ctx.moveTo(-s * 0.5, 0);
      ctx.bezierCurveTo(-s * 0.2, -s * 0.28, s * 0.28, -s * 0.22, s * 0.44, 0);
      ctx.bezierCurveTo(s * 0.28, s * 0.22, -s * 0.2, s * 0.28, -s * 0.5, 0);
      ctx.moveTo(-s * 0.5, 0);
      ctx.lineTo(-s * 0.78, -s * 0.3);
      ctx.lineTo(-s * 0.72, 0);
      ctx.lineTo(-s * 0.78, s * 0.3);
      ctx.closePath();
      ctx.stroke();
    };

    const drawGear = (r: number, col: readonly [number, number, number], glow: boolean) => {
      const teeth = 12;
      const iR = r * 0.72;
      ctx.beginPath();
      for (let i = 0; i < teeth * 2; i += 1) {
        const a = (i / (teeth * 2)) * Math.PI * 2;
        const rr = i % 2 === 0 ? r : iR;
        const x = Math.cos(a) * rr;
        const y = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${glow ? 1 : 0.8})`;
      ctx.lineWidth = glow ? 3 : 1.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      ctx.stroke();
    };

    const tick = () => {
      const W = canvas.width;
      const R = W * 0.36;
      const unlocks = visualUnlocks(playRef.current.badges);
      const speed = orbitSpeed(playRef.current.accepting);
      const now = Date.now();
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(0, 0, W, W);
      ctx.save();
      ctx.translate(W / 2, W / 2);

      const ring: readonly [number, number, number] = unlocks.goldRing ? [201, 148, 58] : [80, 120, 180];
      ctx.beginPath();
      ctx.arc(0, 0, R * 1.04, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${ring[0]},${ring[1]},${ring[2]},0.7)`;
      ctx.lineWidth = unlocks.goldRing ? 2.4 : 1.2;
      ctx.stroke();

      gearAngle += unlocks.gearGlow ? 0.02 : 0.011;
      ctx.save();
      ctx.rotate(gearAngle);
      drawGear(R * 0.28, unlocks.gearGlow ? [232, 184, 75] : [180, 130, 40], unlocks.gearGlow);
      ctx.restore();

      ctx.fillStyle = 'rgba(201,148,58,0.95)';
      ctx.font = `700 ${Math.round(W * 0.05)}px "Space Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('○-81-○', 0, 0);

      for (const fish of fishRef.current) {
        if (fish.id === 2 && !unlocks.purpleFish) continue;
        fish.glowing = now < fish.glowUntil;
        fish.orbitAngle += speed * fish.dir;
        const fx = Math.cos(fish.orbitAngle) * R;
        const fy = Math.sin(fish.orbitAngle) * R;
        fish.trail.push({ x: fx, y: fy });
        if (fish.trail.length > 18) fish.trail.shift();
        for (let j = 0; j < fish.trail.length - 1; j += 1) {
          const alpha = (j / fish.trail.length) * (unlocks.brightTrails ? 0.55 : 0.28);
          ctx.strokeStyle = `rgba(${fish.color[0]},${fish.color[1]},${fish.color[2]},${alpha})`;
          ctx.lineWidth = unlocks.brightTrails ? 2 : 1.2;
          ctx.beginPath();
          ctx.moveTo(fish.trail[j].x, fish.trail[j].y);
          ctx.lineTo(fish.trail[j + 1].x, fish.trail[j + 1].y);
          ctx.stroke();
        }
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(fish.orbitAngle + (fish.dir > 0 ? 0 : Math.PI));
        const size = W * (fish.glowing ? FISH_GLOW_SCALE : FISH_DRAW_SCALE);
        drawFish(fish.color, size, fish.hooked, fish.glowing);
        ctx.restore();
        fish.px = fx;
        fish.py = fy;
      }
      for (const fish of fishRef.current) {
        if (fish.id === 2 && !unlocks.purpleFish) continue;
        ctx.save();
        ctx.translate(fish.px, fish.py);
        const label = colorName(fish.id);
        ctx.font = `700 ${Math.round(W * (fish.glowing ? 0.048 : 0.04))}px "Space Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.strokeText(label, 0, -W * (fish.glowing ? 0.12 : 0.1));
        ctx.fillStyle = `rgba(${fish.color[0]},${fish.color[1]},${fish.color[2]},1)`;
        ctx.fillText(label, 0, -W * (fish.glowing ? 0.12 : 0.1));
        ctx.restore();
      }
      ctx.restore();
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  function flash(id: number) {
    const fish = fishRef.current.find(item => item.id === id);
    if (!fish) return;
    fish.glowUntil = Date.now() + 420;
    fish.glowing = true;
  }

  async function playSequence(sequence: number[]) {
    playRef.current.showing = true;
    playRef.current.accepting = false;
    setAccepting(false);
    setTapCount(0);
    setSequenceLength(sequence.length);
    setStatus('Watch the fish light up in order.');
    for (const id of sequence) {
      flash(id);
      await new Promise(resolve => window.setTimeout(resolve, FISH_FLASH_MS));
    }
    playRef.current.showing = false;
    playRef.current.accepting = true;
    playRef.current.input = [];
    setAccepting(true);
    setTapCount(0);
    setStatus('Your turn. Tap the fish in the same order.');
  }

  async function startGame() {
    if (busy) return;
    setBusy(true);
    sessionIdRef.current = null;
    let sequence: number[];
    if (signedInRef.current) {
      try {
        const res = await fetch('/api/living-archive/game', {
          method: 'POST',
          credentials: 'include',
        });
        const body = await res.json() as { sessionId?: string; sequence?: number[] };
        if (!res.ok || !body.sessionId || !Array.isArray(body.sequence) || body.sequence.length < 1) {
          setStatus('The verified game could not start. Try again.');
          setBusy(false);
          return;
        }
        sessionIdRef.current = body.sessionId;
        sequence = body.sequence;
      } catch {
        setStatus('The verified game could not start. Try again.');
        setBusy(false);
        return;
      }
    } else {
      const pool = playableFishForRound(visitBestRef.current, progressRef.current.badges).includes(2)
        ? ['orbit_keeper']
        : [];
      sequence = nextSequenceStep([], pool);
    }
    playRef.current.sequence = sequence;
    setRound(1);
    await playSequence(sequence);
    setBusy(false);
  }

  async function tapFish(id: number) {
    if (!playRef.current.accepting || playRef.current.showing) return;
    flash(id);
    const nextInput = [...playRef.current.input, id];
    playRef.current.input = nextInput;
    setTapCount(nextInput.length);
    const expected = playRef.current.sequence;
    const index = nextInput.length - 1;
    if (nextInput[index] !== expected[index]) {
      playRef.current.accepting = false;
      setAccepting(false);
      setStatus(signedInRef.current
        ? 'Sequence broken. Start again to keep your saved best round.'
        : 'Sequence broken. Start again to play another round.');
      setRound(0);
      if (signedInRef.current && sessionIdRef.current) {
        void fetch('/api/living-archive/game/miss', {
          method: 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ sessionId: sessionIdRef.current }),
        }).catch(() => undefined);
      }
      return;
    }
    if (nextInput.length !== expected.length) return;
    playRef.current.accepting = false;
    setAccepting(false);
    const cleared = expected.length;
    const gained = pointsForRound(cleared);
    if (signedInRef.current) {
      setStatus(`Round ${cleared} clear. Checking this round.`);
      try {
        const res = await fetch('/api/living-archive/game/round', {
          method: 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            sessionId: sessionIdRef.current,
            round: cleared,
            taps: nextInput,
          }),
        });
        const body = await res.json() as {
          progress?: FishProgress;
          sequence?: number[] | null;
          gained?: number;
        };
        if (!res.ok || !body.progress || typeof body.progress.score !== 'number') {
          setStatus('This round could not be verified.');
          setRound(0);
          return;
        }
        remember(body.progress);
        setStatus(`Round ${cleared} clear. ${body.gained ?? gained} points.`);
        if (!body.sequence || body.sequence.length < 1) {
          setRound(0);
          return;
        }
        playRef.current.sequence = body.sequence;
        setRound(body.sequence.length);
        setBusy(true);
        await playSequence(body.sequence);
        setBusy(false);
      } catch {
        setStatus('This round could not be verified.');
        setRound(0);
      }
      return;
    }
    const current = progressRef.current;
    const bestRound = Math.max(current.bestRound, cleared);
    visitBestRef.current = Math.max(visitBestRef.current, cleared);
    const badges = badgesForRound(bestRound);
    remember({
      score: current.score + gained,
      bestRound,
      badges,
      updatedAt: null,
    });
    setStatus(`Round ${cleared} clear. ${gained} points.`);
    const pool = playableFishForRound(bestRound, badges).includes(2) ? ['orbit_keeper'] : badges;
    const grown = nextSequenceStep(expected, pool);
    playRef.current.sequence = grown;
    setRound(grown.length);
    setBusy(true);
    await playSequence(grown);
    setBusy(false);
  }

  function hitFish(clientX: number, clientY: number) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(rect.width, 1);
    const scaleY = canvas.height / Math.max(rect.height, 1);
    const x = (clientX - rect.left) * scaleX - canvas.width / 2;
    const y = (clientY - rect.top) * scaleY - canvas.height / 2;
    const hit = fishHitRadius(canvas.width, rect.width);
    let bestId: number | null = null;
    let bestDist = hit;
    for (const fish of fishRef.current) {
      if (fish.id === 2 && !visualUnlocks(playRef.current.badges).purpleFish) continue;
      const dist = Math.hypot(x - fish.px, y - fish.py);
      if (dist < bestDist) {
        bestDist = dist;
        bestId = fish.id;
      }
    }
    if (bestId !== null) void tapFish(bestId);
  }

  const counter = tapCounterLabel({ accepting, tapped: tapCount, length: sequenceLength });
  return (
    <section className="mt-8" aria-labelledby="fish-game-title">
      <h2 id="fish-game-title" className="text-xl font-semibold text-white">Signal Fish game</h2>
      <div className="mt-4 rounded-2xl border border-[#C9943A]/50 bg-[#120e08] px-4 py-3">
        <h3 className="text-lg font-semibold text-white">How to play</h3>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-base text-gray-200">
          {FISH_HOW_TO_PLAY.map(step => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>
      <p className="mt-3 text-sm text-[#C9943A]">{PRIZE_NOTE}</p>
      {!signedIn ? (
        <p className="mt-2 text-sm text-gray-300">
          {FISH_SIGN_IN_NOTE}{' '}
          <a className="font-semibold text-[#f2e2c4] underline" href={`/gate?next=${encodeURIComponent(signInNext)}`}>Sign in with LinkedIn</a>
        </p>
      ) : (
        <p className="mt-2 text-sm text-gray-300">Signed in. Verified rounds save to your BaileyOS account.</p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="inline-flex min-h-12 items-center rounded border border-[#C9943A] px-4 font-semibold text-[#C9943A]"
          onClick={() => void startGame()}
        >
          {round ? 'Restart' : 'Start'}
        </button>
        {counter ? (
          <p className="font-mono text-lg text-white" role="status">{counter}</p>
        ) : null}
        <FishSharePanel
          bestRound={signedIn ? progress.bestRound : Math.max(visitBestRef.current, round)}
          score={signedIn ? progress.score : 0}
          badges={signedIn ? progress.badges : []}
          member={signedIn}
        />
      </div>
      <div className="mt-4 overflow-hidden rounded-2xl border border-[#C9943A]/40 bg-black">
        <canvas
          ref={canvasRef}
          className="mx-auto block max-w-full cursor-pointer touch-manipulation"
          onPointerDown={event => {
            event.preventDefault();
            hitFish(event.clientX, event.clientY);
          }}
          aria-label="Orbiting fish around a gold gear. Each fish shows its color name."
        />
      </div>
      <p className="mt-3 font-mono text-sm text-[#f2e2c4]" role="status">{status}</p>
      <p className="mt-2 text-lg text-white">Score {progress.score} · Best round {progress.bestRound}{round ? ` · Current round ${round}` : ''}</p>
      <FishSharePanel
        panelId="fish-share-result"
        bestRound={signedIn ? progress.bestRound : Math.max(visitBestRef.current, round)}
        score={signedIn ? progress.score : 0}
        badges={signedIn ? progress.badges : []}
        member={signedIn}
      />
      <h3 className="mt-4 text-base font-semibold text-white">Progress badges</h3>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {FISH_PROGRESS_BADGES.map(badge => (
          <li key={badge.id} className="rounded-xl border border-[#C9943A]/40 px-3 py-2 text-sm text-gray-200">
            <span className="font-semibold text-white">{badge.title}</span>
            {' · '}
            {signedIn && progress.badges.includes(badge.id) ? `Unlocked: ${badge.unlock}` : signedIn ? `Reach round ${badge.round}` : 'Members only'}
          </li>
        ))}
      </ul>
      <h3 className="mt-4 text-base font-semibold text-white">Intelligence badges</h3>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {FISH_INTELLIGENCE_BADGES.map(badge => (
          <li key={badge.id} className="rounded-xl border border-[#C9943A]/40 px-3 py-2 text-sm text-gray-200">
            <span className="font-semibold text-white">{badge.title}</span>
            {' · '}
            {signedIn && progress.badges.includes(badge.id) ? `Unlocked: ${badge.unlock}` : signedIn ? badge.unlock : 'Members only'}
          </li>
        ))}
      </ul>
    </section>
  );
}
