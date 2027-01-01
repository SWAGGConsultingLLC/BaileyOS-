import { ImageResponse } from 'next/og';
import { moonDayView } from '@/lib/moon/cycle';
import { cleanShareName, moonOgAlt } from '@/lib/moon/share';
import { MOON_SHARE_CYCLE } from '@/lib/moon/copy';
import { PUBLIC_PLACE } from '@/lib/seo/site';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

function MoonDisk({ illumination, waxing }: { illumination: number; waxing: boolean }) {
  const lit = Math.max(0, Math.min(1, illumination));
  const size = 220;
  const shadowShift = (waxing ? -1 : 1) * lit * size;
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        background: '#E8B84B',
        border: '8px solid #C9943A',
        display: 'flex',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: shadowShift,
          width: size,
          height: size,
          borderRadius: size / 2,
          background: '#0A1628',
          display: 'flex',
        }}
      />
    </div>
  );
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const day = Number(url.searchParams.get('day') || '1');
  const view = Number.isInteger(day) ? moonDayView(day) : null;
  const safeDay = view ? day : 1;
  const shown = view ?? moonDayView(1);
  const name = cleanShareName(url.searchParams.get('as'));
  const phaseName = shown?.phase.name ?? 'Moon';
  const illumination = shown?.phase.illumination ?? 0;
  const waxing = shown?.phase.waxing ?? true;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#0A1628',
          color: '#F4F8FF',
          padding: '56px 68px',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', fontSize: 36, fontWeight: 700, letterSpacing: 2 }}>BaileyOS</div>
          <div style={{ display: 'flex', fontSize: 24, color: '#14A8AD' }}>{PUBLIC_PLACE}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 48 }}>
          <MoonDisk illumination={illumination} waxing={waxing} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', fontSize: 56, fontWeight: 700, color: '#E8B84B' }}>
              Day {safeDay} of 28
            </div>
            <div style={{ display: 'flex', fontSize: 36 }}>{phaseName}</div>
            <div style={{ display: 'flex', fontSize: 32, color: '#C3D0E3' }}>{MOON_SHARE_CYCLE}</div>
            {name ? <div style={{ display: 'flex', fontSize: 28, color: '#F4F8FF' }}>{name}</div> : null}
          </div>
        </div>
        <div style={{ display: 'flex', fontSize: 24, color: '#14A8AD' }}>{moonOgAlt(safeDay, phaseName, name)}</div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
