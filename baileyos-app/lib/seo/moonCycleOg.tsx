import { PUBLIC_PLACE } from './site';
import { MOON_CYCLE_OG_ALT, MOON_CYCLE_OG_DATES, MOON_CYCLE_OG_LINE } from './moonCycle';

export const MOON_CYCLE_OG_SIZE = { width: 1200, height: 630 };
export { MOON_CYCLE_OG_ALT };

export function MoonCycleOgImage() {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background: '#0A1628',
        color: '#F4F8FF',
        padding: '64px 72px',
        fontFamily: 'sans-serif',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
        <div
          style={{
            width: 72,
            height: 72,
            borderRadius: 18,
            background: '#0F1E35',
            border: '3px solid #C9943A',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              width: 34,
              height: 40,
              border: '4px solid #14A8AD',
              borderBottom: 'none',
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
            }}
          />
        </div>
        <div style={{ display: 'flex', fontSize: 42, fontWeight: 700, letterSpacing: 2 }}>BaileyOS</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', fontSize: 64, fontWeight: 700, color: '#E8B84B', lineHeight: 1.1 }}>
          {MOON_CYCLE_OG_LINE}
        </div>
        <div style={{ display: 'flex', fontSize: 40, color: '#F4F8FF' }}>{MOON_CYCLE_OG_DATES}</div>
      </div>
      <div style={{ display: 'flex', fontSize: 28, color: '#14A8AD', letterSpacing: 1 }}>{PUBLIC_PLACE}</div>
    </div>
  );
}
