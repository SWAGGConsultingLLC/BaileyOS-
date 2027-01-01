import { ImageResponse } from 'next/og';
import { SIGNAL_ARK_DESCRIPTION, SIGNAL_ARK_TITLE } from '@/lib/seo/copy';
import { PUBLIC_PLACE } from '@/lib/seo/site';
const SIGNAL_ARK_OG_ALT = 'Signal Ark share card for BaileyOS in Grand Junction, CO';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

export function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#050810',
          color: '#F4F8FF',
          padding: '56px 68px',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', fontSize: 36, fontWeight: 700, letterSpacing: 2 }}>BaileyOS</div>
          <div style={{ display: 'flex', fontSize: 24, color: '#00f5ff' }}>{PUBLIC_PLACE}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', fontSize: 64, fontWeight: 700, color: '#ffd700' }}>{SIGNAL_ARK_TITLE}</div>
          <div style={{ display: 'flex', fontSize: 28, color: '#C3D0E3' }}>{SIGNAL_ARK_DESCRIPTION}</div>
        </div>
        <div style={{ display: 'flex', fontSize: 24, color: '#00f5ff' }}>{SIGNAL_ARK_OG_ALT}</div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
