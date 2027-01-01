'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  EMPTY_FISH_PROGRESS,
  FISH_BADGES,
  FISH_COLORS,
  PRIZE_NOTE,
  badgesForRound,
  nextSequenceStep,
  pointsForRound,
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
  trail: Array<{ x: number; y: number }>;
  px: number;
  py: number;
};

function makeFish(): Fish[] {
  return [
    { id: 0, label: FISH_COLORS.blue.label, color: FISH_COLORS.blue.rgb, orbitAngle: Math.PI * 1.25, hooked: false, dir: 1, glowing: false, trail: [], px: 0, py: 0 },
    { id: 1, label: FISH_COLORS.gold.label, color: FISH_COLORS.gold.rgb, orbitAngle: Math.PI * 0.75, hooked: true, dir: -1, glowing: false, trail: [], px: 0, py: 0 },
    { id: 2, label: FISH_COLORS.purple.label, color: FISH_COLORS.purple.rgb, orbitAngle: Math.PI * 1.75, hooked: true, dir: 1, glowing: false, trail: [], px: 0, py: 0 },
    { id: 3, label: FISH_COLORS.green.label, color: FISH_COLORS.green.rgb, orbitAngle: Math.PI * 0.25, hooked: false, dir: -1, glowing: false, trail: [], px: 0, py: 0 },
  ];
}

export function LivingArchiveFishGame() {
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
  const [round, setRound] = useState(0);
  const [status, setStatus] = useState('Watch the fish, then repeat the growing sequence.');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/living-archive/progress', { cache: 'no-store', credentials: 'include' })
      .then(async res => {
        if (!res.ok) return;
        const body = await res.json() as FishProgress;
        if (!cancelled && body && typeof body.score === 'number') {
          progressRef.current = body;
          setProgress(body);
          playRef.current.badges = body.badges || [];
        }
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
    let frame = 0;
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
      const boost = glowing ? 2 : 0;
      ctx.lineJoin = 'round';
      for (let g = 2; g >= 0; g -= 1) {
        ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${(14 + g * 24 + boost * 20) / 255})`;
        ctx.lineWidth = 1 + g * 1.4 + boost;
        fishShape(size);
      }
      ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${glowing ? 1 : 0.75})`;
      ctx.lineWidth = 1.5 + boost * 0.5;
      fishShape(size);
      ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},0.9)`;
      ctx.beginPath();
      ctx.arc(size * 0.3, -size * 0.08, glowing ? 2.4 : 1.6, 0, Math.PI * 2);
      ctx.fill();
      if (hooked) {
        ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},0.6)`;
        ctx.lineWidth = 1.2;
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
      frame += 1;
      const W = canvas.width;
      const R = W * 0.34;
      const unlocks = visualUnlocks(playRef.current.badges);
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
        fish.orbitAngle += 0.013 * fish.dir;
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
        drawFish(fish.color, W * 0.055, fish.hooked, fish.glowing);
        if (fish.glowing) {
          ctx.fillStyle = `rgba(${fish.color[0]},${fish.color[1]},${fish.color[2]},0.85)`;
          ctx.font = `${Math.round(W * 0.02)}px "Space Mono", monospace`;
          ctx.fillText(fish.label, 0, -W * 0.075);
        }
        ctx.restore();
        fish.px = fx;
        fish.py = fy;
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

  async function saveProgress(next: FishProgress) {
    try {
      const res = await fetch('/api/living-archive/progress', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          score: next.score,
          bestRound: next.bestRound,
          badges: next.badges,
        }),
      });
      if (!res.ok) return;
      const body = await res.json() as FishProgress;
      if (body && typeof body.score === 'number') {
        progressRef.current = body;
        setProgress(body);
      }
    } catch {
      progressRef.current = next;
      setProgress(next);
    }
  }

  function flash(id: number) {
    const fish = fishRef.current.find(item => item.id === id);
    if (!fish) return;
    fish.glowing = true;
    window.setTimeout(() => { fish.glowing = false; }, 420);
  }

  async function playSequence(sequence: number[]) {
    playRef.current.showing = true;
    playRef.current.accepting = false;
    setStatus('Watch the sequence.');
    for (const id of sequence) {
      flash(id);
      await new Promise(resolve => window.setTimeout(resolve, 620));
    }
    playRef.current.showing = false;
    playRef.current.accepting = true;
    playRef.current.input = [];
    setStatus('Your turn. Repeat the sequence.');
  }

  async function startGame() {
    if (busy) return;
    setBusy(true);
    const sequence = nextSequenceStep([], progressRef.current.badges);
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
    const expected = playRef.current.sequence;
    const index = nextInput.length - 1;
    if (nextInput[index] !== expected[index]) {
      playRef.current.accepting = false;
      setStatus('Sequence broken. Start again to keep your best round.');
      setRound(0);
      return;
    }
    if (nextInput.length !== expected.length) return;
    playRef.current.accepting = false;
    const cleared = expected.length;
    const gained = pointsForRound(cleared);
    const current = progressRef.current;
    const bestRound = Math.max(current.bestRound, cleared);
    const badges = badgesForRound(bestRound);
    const nextProgress: FishProgress = {
      score: current.score + gained,
      bestRound,
      badges,
      updatedAt: new Date().toISOString(),
    };
    progressRef.current = nextProgress;
    setProgress(nextProgress);
    playRef.current.badges = badges;
    setStatus(`Round ${cleared} clear. ${gained} points.`);
    await saveProgress(nextProgress);
    const grown = nextSequenceStep(expected, badges);
    playRef.current.sequence = grown;
    setRound(grown.length);
    setBusy(true);
    await playSequence(grown);
    setBusy(false);
  }

  function onCanvasClick(event: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left - canvas.width / 2;
    const y = event.clientY - rect.top - canvas.height / 2;
    const hit = canvas.width * 0.08;
    for (const fish of fishRef.current) {
      if (fish.id === 2 && !visualUnlocks(progress.badges).purpleFish) continue;
      const dx = x - fish.px;
      const dy = y - fish.py;
      if (Math.hypot(dx, dy) < hit) {
        void tapFish(fish.id);
        return;
      }
    }
  }

  return (
    <section className="mt-8" aria-labelledby="fish-game-title">
      <h2 id="fish-game-title" className="text-xl font-semibold text-white">Living Archive fish game</h2>
      <p className="mt-2 text-lg text-gray-200">
        Four fish orbit a gold gear. Repeat the growing color sequence. Original sync order is blue, gold, then green.
      </p>
      <p className="mt-2 text-sm text-[#C9943A]">{PRIZE_NOTE}</p>
      <div className="mt-4 overflow-hidden rounded-2xl border border-[#C9943A]/40 bg-black">
        <canvas
          ref={canvasRef}
          className="mx-auto block max-w-full cursor-pointer"
          onClick={onCanvasClick}
          aria-label="Orbiting fish around a gold gear"
        />
      </div>
      <p className="mt-3 font-mono text-sm text-[#f2e2c4]" role="status">{status}</p>
      <p className="mt-2 text-lg text-white">Score {progress.score} · Best round {progress.bestRound}{round ? ` · Current round ${round}` : ''}</p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {FISH_BADGES.map(badge => (
          <li key={badge.id} className="rounded-xl border border-[#C9943A]/40 px-3 py-2 text-sm text-gray-200">
            <span className="font-semibold text-white">{badge.title}</span>
            {' · '}
            {progress.badges.includes(badge.id) ? `Unlocked: ${badge.unlock}` : `Reach round ${badge.round}`}
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="mt-4 inline-flex min-h-12 items-center rounded border border-[#C9943A] px-4 font-semibold text-[#C9943A]"
        onClick={() => void startGame()}
      >
        {round ? 'Restart sequence' : 'Start game'}
      </button>
    </section>
  );
}
