'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  CAP_RADIUS_KM,
  GROUND_COLOR,
  VERTICAL_EXAGGERATION,
  buildSampleCockpit,
  formatFt,
  isOnCap,
  type HazardMark,
  type SampleCockpit,
  type TerrainVertex,
} from '@/lib/cockpit/sampleView';

const VIEW = buildSampleCockpit();
const FT_TO_KM = 0.0003048;
const DEFAULT_YAW = 118;
const DEFAULT_PITCH = 28;
const CAMERA_DISTANCE_KM = 74;

type LayerId = 'ground' | 'terrain' | 'constellation' | 'ring';

type CamPoint = { right: number; up: number; depth: number };

function wrap(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function upKm(feet: number): number {
  return feet * FT_TO_KM * VERTICAL_EXAGGERATION;
}

function cameraPose(yawDeg: number, pitchDownDeg: number): { x: number; y: number; z: number } {
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDownDeg * Math.PI) / 180;
  const horiz = CAMERA_DISTANCE_KM * Math.cos(pitch);
  return {
    x: -horiz * Math.sin(yaw),
    y: 1.2 + CAMERA_DISTANCE_KM * Math.sin(pitch),
    z: -horiz * Math.cos(yaw),
  };
}

function toCamera(
  eastKm: number,
  northKm: number,
  feet: number,
  yawDeg: number,
  pitchDownDeg: number,
): CamPoint {
  const cam = cameraPose(yawDeg, pitchDownDeg);
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDownDeg * Math.PI) / 180;
  const dx = eastKm - cam.x;
  const dy = upKm(feet) - cam.y;
  const dz = northKm - cam.z;
  const forward = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  const right = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  return {
    right,
    up: dy * Math.cos(pitch) + forward * Math.sin(pitch),
    depth: forward * Math.cos(pitch) - dy * Math.sin(pitch),
  };
}

function clipNear(a: CamPoint, b: CamPoint, near: number): [CamPoint, CamPoint] | null {
  const aIn = a.depth >= near;
  const bIn = b.depth >= near;
  if (!aIn && !bIn) return null;
  if (aIn && bIn) return [a, b];
  const t = (near - a.depth) / (b.depth - a.depth);
  const hit = {
    right: a.right + (b.right - a.right) * t,
    up: a.up + (b.up - a.up) * t,
    depth: near,
  };
  return aIn ? [a, hit] : [hit, b];
}

function screenOf(point: CamPoint, width: number, height: number, focal: number): { x: number; y: number } {
  const scale = focal / point.depth;
  return { x: width / 2 + point.right * scale, y: height * 0.42 - point.up * scale };
}

function drawLine(
  ctx: CanvasRenderingContext2D,
  a: CamPoint,
  b: CamPoint,
  width: number,
  height: number,
  focal: number,
  color: string,
  strokeWidth: number,
  dash: readonly number[],
) {
  const clipped = clipNear(a, b, 0.35);
  if (!clipped) return;
  const [p, q] = clipped;
  const sp = screenOf(p, width, height, focal);
  const sq = screenOf(q, width, height, focal);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = strokeWidth;
  ctx.setLineDash(dash.slice());
  ctx.beginPath();
  ctx.moveTo(sp.x, sp.y);
  ctx.lineTo(sq.x, sq.y);
  ctx.stroke();
  ctx.restore();
}

function paintLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
) {
  ctx.font = '12px ui-sans-serif, system-ui, sans-serif';
  const pad = 4;
  const box = ctx.measureText(text);
  ctx.fillStyle = 'rgba(18, 18, 18, 0.86)';
  ctx.fillRect(x, y - 12, box.width + pad * 2, 16);
  ctx.fillStyle = color;
  ctx.fillText(text, x + pad, y);
}

function drawGround(
  ctx: CanvasRenderingContext2D,
  view: SampleCockpit,
  yaw: number,
  pitch: number,
  width: number,
  height: number,
  focal: number,
) {
  for (const radius of view.ringsKm) {
    const steps = 72;
    for (let i = 0; i < steps; i += 1) {
      const a0 = (i / steps) * Math.PI * 2;
      const a1 = ((i + 1) / steps) * Math.PI * 2;
      drawLine(
        ctx,
        toCamera(radius * Math.sin(a0), radius * Math.cos(a0), 0, yaw, pitch),
        toCamera(radius * Math.sin(a1), radius * Math.cos(a1), 0, yaw, pitch),
        width,
        height,
        focal,
        '#3a3a3a',
        1,
        [],
      );
    }
  }
  for (let bearing = 0; bearing < 360; bearing += 30) {
    const rad = (bearing * Math.PI) / 180;
    const major = bearing % 90 === 0;
    drawLine(
      ctx,
      toCamera(0, 0, 0, yaw, pitch),
      toCamera(46 * Math.sin(rad), 46 * Math.cos(rad), 0, yaw, pitch),
      width,
      height,
      focal,
      major ? '#5c5c5c' : '#2e2e2e',
      major ? 1.5 : 1,
      [],
    );
  }
  const letters: [string, number][] = [['N', 0], ['E', 90], ['S', 180], ['W', 270]];
  for (const [letter, bearing] of letters) {
    const rad = (bearing * Math.PI) / 180;
    const point = toCamera(42 * Math.sin(rad), 42 * Math.cos(rad), 0, yaw, pitch);
    if (point.depth < 0.35) continue;
    const at = screenOf(point, width, height, focal);
    ctx.fillStyle = '#d5d5d5';
    ctx.font = 'bold 13px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(letter, at.x - 4, at.y);
  }
}

function drawCap(ctx: CanvasRenderingContext2D, view: SampleCockpit, yaw: number, pitch: number, width: number, height: number, focal: number) {
  const { cols, vertices, cap } = view.terrain;
  const rows = view.terrain.rows;
  const quads: { corners: CamPoint[]; depth: number }[] = [];
  for (let row = 0; row < rows - 1; row += 1) {
    for (let col = 0; col < cols - 1; col += 1) {
      const indexes = [row * cols + col, row * cols + col + 1, (row + 1) * cols + col + 1, (row + 1) * cols + col];
      const cell = indexes.map((index) => vertices[index]).filter((vertex): vertex is TerrainVertex => Boolean(vertex));
      if (cell.length !== 4 || !cell.every((vertex) => isOnCap(vertex.eastKm, vertex.northKm))) continue;
      const corners = cell.map((vertex) => toCamera(vertex.eastKm, vertex.northKm, vertex.relativeFt, yaw, pitch));
      quads.push({ corners, depth: corners.reduce((sum, corner) => sum + corner.depth, 0) / 4 });
    }
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const quad of quads) {
    if (quad.corners.some((corner) => corner.depth < 0.35)) continue;
    ctx.beginPath();
    quad.corners.forEach((corner, index) => {
      const at = screenOf(corner, width, height, focal);
      if (index === 0) ctx.moveTo(at.x, at.y);
      else ctx.lineTo(at.x, at.y);
    });
    ctx.closePath();
    ctx.fillStyle = '#5a5046';
    ctx.fill();
  }
  const steps = 72;
  for (let i = 0; i < steps; i += 1) {
    const a0 = (i / steps) * Math.PI * 2;
    const a1 = ((i + 1) / steps) * Math.PI * 2;
    drawLine(
      ctx,
      toCamera(cap.eastKm + CAP_RADIUS_KM * Math.sin(a0), cap.northKm + CAP_RADIUS_KM * Math.cos(a0), cap.relativeFt, yaw, pitch),
      toCamera(cap.eastKm + CAP_RADIUS_KM * Math.sin(a1), cap.northKm + CAP_RADIUS_KM * Math.cos(a1), cap.relativeFt, yaw, pitch),
      width,
      height,
      focal,
      '#efe6d4',
      1.6,
      [],
    );
  }
}

function drawTerrain(
  ctx: CanvasRenderingContext2D,
  view: SampleCockpit,
  yaw: number,
  pitch: number,
  width: number,
  height: number,
  focal: number,
) {
  drawCap(ctx, view, yaw, pitch, width, height, focal);
  const { cols, vertices } = view.terrain;
  const rows = view.terrain.rows;
  const lines: { a: CamPoint; b: CamPoint; color: string; width: number }[] = [];
  const pushEdge = (ia: number, ib: number) => {
    const va = vertices[ia];
    const vb = vertices[ib];
    if (!va || !vb) return;
    const capA = isOnCap(va.eastKm, va.northKm);
    const capB = isOnCap(vb.eastKm, vb.northKm);
    const mean = (va.relativeFt + vb.relativeFt) / 2;
    const shade = Math.round(70 + Math.max(0, Math.min(1, mean / view.terrain.capRelativeFt)) * 120);
    lines.push({
      a: toCamera(va.eastKm, va.northKm, va.relativeFt, yaw, pitch),
      b: toCamera(vb.eastKm, vb.northKm, vb.relativeFt, yaw, pitch),
      color: capA && capB ? '#d9d0c2' : capA || capB ? '#efe6d4' : `rgb(${shade},${shade - 8},${shade - 18})`,
      width: capA || capB ? 1.3 : 1,
    });
  };
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const index = row * cols + col;
      if (col + 1 < cols) pushEdge(index, index + 1);
      if (row + 1 < rows) pushEdge(index, index + cols);
    }
  }
  lines.sort((p, q) => (q.a.depth + q.b.depth) - (p.a.depth + p.b.depth));
  for (const line of lines) drawLine(ctx, line.a, line.b, width, height, focal, line.color, line.width, []);

  let previous: CamPoint | null = null;
  for (const point of view.corridor.points) {
    const here = toCamera(point.eastKm, point.northKm, point.relativeFt + 80, yaw, pitch);
    if (previous) drawLine(ctx, previous, here, width, height, focal, '#f0d78c', 2.4, []);
    previous = here;
  }
  const cap = view.terrain.cap;
    const capPoint = toCamera(cap.eastKm, cap.northKm, cap.relativeFt + 280, yaw, pitch);
  if (capPoint.depth >= 0.35) {
    const at = screenOf(capPoint, width, height, focal);
    paintLabel(ctx, view.terrain.label, at.x + 8, at.y, '#f3efe4');
    paintLabel(ctx, 'flat basalt cap', at.x + 8, at.y + 18, '#efe6d4');
  }
  const road = view.corridor.points[2];
  if (road) {
    const roadPoint = toCamera(road.eastKm, road.northKm, road.relativeFt + 220, yaw, pitch);
    if (roadPoint.depth >= 0.35) {
      const at = screenOf(roadPoint, width, height, focal);
      paintLabel(ctx, view.corridor.label, at.x + 8, at.y - 8, '#f0d78c');
    }
  }
}

function drawConstellation(
  ctx: CanvasRenderingContext2D,
  view: SampleCockpit,
  yaw: number,
  pitch: number,
  width: number,
  height: number,
  focal: number,
  focusId: string | null,
) {
  for (const node of view.nodes) {
    const top = toCamera(node.plumb.x, node.plumb.z, node.plumb.fromY, yaw, pitch);
    const foot = toCamera(node.plumb.x, node.plumb.z, node.plumb.toY, yaw, pitch);
    drawLine(ctx, foot, top, width, height, focal, node.color, focusId === node.id ? 2.4 : 1.4, []);
    if (top.depth < 0.35) continue;
    const at = screenOf(top, width, height, focal);
    ctx.beginPath();
    ctx.fillStyle = node.color;
    ctx.arc(at.x, at.y, focusId === node.id ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    paintLabel(ctx, node.name, at.x + 8, at.y - 8, node.color);
  }
}

function ringPoint(bearing: number, yaw: number, width: number, height: number): { x: number; y: number } | null {
  let delta = bearing - yaw;
  delta = ((delta + 540) % 360) - 180;
  if (Math.abs(delta) > 112) return null;
  const t = delta / 112;
  return {
    x: width / 2 + t * width * 0.4,
    y: height * 0.42 + t * t * height * 0.045,
  };
}

function drawRing(
  ctx: CanvasRenderingContext2D,
  view: SampleCockpit,
  yaw: number,
  width: number,
  height: number,
) {
  ctx.save();
  ctx.strokeStyle = '#6a6a6a';
  ctx.lineWidth = 1;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(width * 0.08, height * 0.42);
  ctx.quadraticCurveTo(width / 2, height * 0.5, width * 0.92, height * 0.42);
  ctx.stroke();
  for (let bearing = 0; bearing < 360; bearing += 15) {
    const at = ringPoint(bearing, yaw, width, height);
    if (!at) continue;
    const major = bearing % 90 === 0;
    ctx.strokeStyle = major ? '#cfcfcf' : '#6e6e6e';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(at.x, at.y - (major ? 9 : 5));
    ctx.lineTo(at.x, at.y + (major ? 4 : 3));
    ctx.stroke();
    if (major) {
      const letter = bearing === 0 ? 'N' : bearing === 90 ? 'E' : bearing === 180 ? 'S' : 'W';
      ctx.fillStyle = '#d5d5d5';
      ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText(letter, at.x - 4, at.y - 12);
    }
  }
  const placed: { x: number; y: number }[] = [];
  const placeSkyLabel = (text: string, at: { x: number; y: number }, color: string, lift: number) => {
    let x = at.x + 8;
    let y = Math.min(at.y - lift, 78);
    for (const spot of placed) {
      if (Math.abs(spot.x - x) < 128 && Math.abs(spot.y - y) < 16) y = spot.y - 16;
    }
    y = Math.max(16, y);
    paintLabel(ctx, text, x, y, color);
    placed.push({ x, y });
  };
  const headingAt = ringPoint(view.heading.bearing, yaw, width, height);
  if (headingAt) {
    ctx.strokeStyle = view.heading.style.color;
    ctx.lineWidth = view.heading.style.width;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(headingAt.x, headingAt.y - 22);
    ctx.lineTo(headingAt.x, headingAt.y + 14);
    ctx.stroke();
    placeSkyLabel(`${view.heading.label} ${view.heading.bearing}°`, headingAt, view.heading.style.color, 34);
  }
  view.hazards.forEach((mark) => {
    drawHazardTick(ctx, mark, yaw, width, height, placeSkyLabel);
  });
  ctx.restore();
}

function drawHazardTick(
  ctx: CanvasRenderingContext2D,
  mark: HazardMark,
  yaw: number,
  width: number,
  height: number,
  placeSkyLabel: (text: string, at: { x: number; y: number }, color: string, lift: number) => void,
) {
  const at = ringPoint(mark.bearing, yaw, width, height);
  if (!at) return;
  ctx.save();
  ctx.strokeStyle = mark.style.color;
  ctx.lineWidth = mark.style.width;
  ctx.setLineDash(mark.style.dash);
  ctx.beginPath();
  ctx.moveTo(at.x, at.y - 12);
  ctx.lineTo(at.x, at.y + 8);
  ctx.stroke();
  ctx.restore();
  placeSkyLabel(`${mark.name} · ${mark.status}`, at, mark.style.color, 18);
}

function drawScene(
  ctx: CanvasRenderingContext2D,
  view: SampleCockpit,
  yaw: number,
  pitch: number,
  layers: Record<LayerId, boolean>,
  focusId: string | null,
  width: number,
  height: number,
) {
  const focal = Math.min(width, height) * 1.05;
  ctx.setLineDash([]);
  ctx.fillStyle = GROUND_COLOR;
  ctx.fillRect(0, 0, width, height);
  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.42);
  sky.addColorStop(0, '#1b1b1b');
  sky.addColorStop(1, GROUND_COLOR);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height * 0.42);

  if (layers.ground) drawGround(ctx, view, yaw, pitch, width, height, focal);
  if (layers.terrain) drawTerrain(ctx, view, yaw, pitch, width, height, focal);

  const origin = toCamera(0, 0, 0, yaw, pitch);
  if (origin.depth >= 0.35) {
    const at = screenOf(origin, width, height, focal);
    ctx.fillStyle = '#D4AF37';
    ctx.beginPath();
    ctx.arc(at.x, at.y, 4, 0, Math.PI * 2);
    ctx.fill();
    paintLabel(ctx, `${view.origin.label} · (0, 0, 0)`, at.x + 8, at.y + 22, '#f3efe4');
  }

  if (layers.constellation) drawConstellation(ctx, view, yaw, pitch, width, height, focal, focusId);
  if (layers.ring) drawRing(ctx, view, yaw, width, height);

  ctx.fillStyle = '#D4AF37';
  ctx.font = '12px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(view.symbolicLabel, 16, height - 16);
}

export function SampleCockpitView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [yaw, setYaw] = useState(DEFAULT_YAW);
  const [pitch, setPitch] = useState(DEFAULT_PITCH);
  const [layers, setLayers] = useState<Record<LayerId, boolean>>({
    ground: true,
    terrain: true,
    constellation: true,
    ring: true,
  });
  const [focusId, setFocusId] = useState<string>(VIEW.nodes[0]?.id ?? '');
  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);
  const focus = VIEW.nodes.find((node) => node.id === focusId) ?? VIEW.nodes[0];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const draw = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(1, rect.width);
      const height = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawScene(ctx, VIEW, yaw, pitch, layers, focusId, width, height);
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [yaw, pitch, layers, focusId]);

  function toggle(id: LayerId) {
    setLayers((current) => ({ ...current, [id]: !current[id] }));
  }

  function lookAt(nodeId: string) {
    const node = VIEW.nodes.find((item) => item.id === nodeId);
    if (!node) return;
    setFocusId(node.id);
    setYaw(node.bearing);
    setPitch(24);
  }

  return (
    <div className="min-h-screen bg-[#121212] text-[#f3efe4]">
      <header className="sticky top-0 z-30 border-b border-[#D4AF37]/40 bg-[#121212]/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3">
          <p className="rounded bg-[#D4AF37] px-3 py-1 font-mono text-sm font-bold tracking-[0.28em] text-[#121212]">SAMPLE</p>
          <div>
            <h1 className="text-xl text-white">BaileyOS Ω cockpit view</h1>
            <p className="text-sm text-[#d9d0c2]">{VIEW.centerNote}</p>
          </div>
        </div>
        <form className="mx-auto mt-3 flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 text-sm" onSubmit={(event) => event.preventDefault()}>
          <label className="flex items-center gap-2">
            View yaw {Math.round(yaw)}°
            <input
              className="w-32"
              type="range"
              min={0}
              max={359}
              value={Math.round(yaw)}
              aria-label="View yaw"
              onChange={(event) => setYaw(Number(event.target.value))}
            />
          </label>
          <label className="flex items-center gap-2">
            View pitch {Math.round(pitch)}°
            <input
              className="w-28"
              type="range"
              min={6}
              max={48}
              value={Math.round(pitch)}
              aria-label="View pitch"
              onChange={(event) => setPitch(Number(event.target.value))}
            />
          </label>
          {([
            ['ground', 'Ground and compass rose'],
            ['terrain', 'Terrain wireframe'],
            ['constellation', 'Agent constellation'],
            ['ring', 'Heading and hazard ring'],
          ] as const).map(([id, label]) => (
            <label key={id} className="flex items-center gap-2">
              <input type="checkbox" checked={layers[id]} onChange={() => toggle(id)} />
              {label}
            </label>
          ))}
          <button
            type="button"
            className="min-h-10 rounded border border-[#D4AF37]/50 px-3"
            onClick={() => {
              setYaw(DEFAULT_YAW);
              setPitch(DEFAULT_PITCH);
              setFocusId(VIEW.nodes[0]?.id ?? '');
            }}
          >
            Reset view
          </button>
          <p>View yaw turns the picture. It is not a live heading.</p>
        </form>
      </header>

      <div className="mx-auto grid max-w-6xl gap-4 px-4 py-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <canvas
          ref={canvasRef}
          className="h-[68vh] min-h-[520px] w-full touch-none rounded border border-[#2e2e2e] bg-[#121212]"
          aria-label="SAMPLE center-origin cockpit view of Grand Junction, CO"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { x: event.clientX, y: event.clientY, yaw, pitch };
          }}
          onPointerMove={(event) => {
            if (!drag.current) return;
            const nextYaw = wrap(drag.current.yaw - (event.clientX - drag.current.x) * 0.28);
            const nextPitch = Math.min(48, Math.max(6, drag.current.pitch + (event.clientY - drag.current.y) * 0.12));
            setYaw(nextYaw);
            setPitch(nextPitch);
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
        />

        <aside className="space-y-4 text-sm" aria-label="Sample readouts">
          <section>
            <h2 className="font-mono text-xs tracking-widest text-[#D4AF37]">ORIGIN</h2>
            <p className="mt-1 text-base text-white">{VIEW.origin.label}</p>
            <p>Local position (0, 0, 0). About {formatFt(VIEW.origin.mslFt)} ft MSL.</p>
            <p>Relative elevation at the origin: {formatFt(VIEW.origin.relativeFt)} ft.</p>
          </section>

          <section>
            <h2 className="font-mono text-xs tracking-widest text-[#D4AF37]">TERRAIN</h2>
            <p className="mt-1">{VIEW.terrain.label}. Flat basalt cap. About {formatFt(VIEW.terrain.capMslFt)} ft MSL.</p>
            <p>Relative elevation of the cap: {formatFt(VIEW.terrain.capRelativeFt)} ft above the origin.</p>
            <p>{VIEW.corridor.label}. The trace is draped on the sample terrain.</p>
            <p>Height drawing uses a {VIEW.verticalExaggeration}× SAMPLE exaggeration. The foot figures stay in true feet.</p>
          </section>

          <section>
            <h2 className="font-mono text-xs tracking-widest text-[#D4AF37]">CONSTELLATION</h2>
            <p className="mt-1">{VIEW.symbolicLabel}</p>
            <p>{VIEW.aglMeaning}</p>
            <ul className="mt-2 space-y-1">
              {VIEW.nodes.map((node) => (
                <li key={node.id}>
                  <button
                    type="button"
                    className="text-left underline decoration-[#D4AF37]/50"
                    style={{ color: node.color }}
                    onClick={() => lookAt(node.id)}
                  >
                    {node.name}
                  </button>
                  <span> · tier {node.tier} · bearing {node.bearing}° · {formatFt(node.aglFt)} ft AGL</span>
                </li>
              ))}
            </ul>
            {focus ? (
              <p className="mt-2">
                {focus.name} plumb drops {formatFt(focus.aglFt)} ft to the terrain directly below. That gap is AGL of the sample marker.
              </p>
            ) : null}
          </section>

          <section>
            <h2 className="font-mono text-xs tracking-widest text-[#D4AF37]">HEADING AND HAZARD RING</h2>
            <p className="mt-1 flex items-center gap-2">
              <span className="inline-block h-[3px] w-10 bg-[#7ec8ff]" data-style="heading-solid" />
              <span>{VIEW.heading.label} {VIEW.heading.bearing}° · solid</span>
            </p>
            <p className="mt-1 flex items-center gap-2">
              <span className="inline-block w-10 border-t-2 border-dashed border-[#ff5a36]" data-style="hazard-dashed" />
              <span>Hazard and drift · dashed</span>
            </p>
            <ul className="mt-2 space-y-1">
              {VIEW.hazards.map((mark) => (
                <li key={mark.id}>{mark.name} · {mark.status} · sample bearing {mark.bearing}°. {mark.detail}.</li>
              ))}
            </ul>
            <p className="mt-2">NWS, USGS, and CoTrip stay PLANNED. These bearings are samples.</p>
          </section>

          <section>
            <h2 className="font-mono text-xs tracking-widest text-[#D4AF37]">STEWARD</h2>
            <p className="mt-1">{VIEW.consensusNote}</p>
          </section>

          <nav className="flex flex-col gap-2 border-t border-[#3a3a3a] pt-3" aria-label="Other pages">
            <a className="text-[#9ad7ff] underline" href="/landing-stone/cockpit">Existing cockpit</a>
            <a className="text-[#9ad7ff] underline" href="/steward">Steward report</a>
          </nav>
        </aside>
      </div>
    </div>
  );
}
