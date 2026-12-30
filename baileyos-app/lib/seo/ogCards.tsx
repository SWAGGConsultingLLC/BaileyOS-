import React from 'react';
import { PUBLIC_PLACE } from './site';

export const OG_SIZE = { width: 1200, height: 630 };

export function BaileyOgCard({ headline, line }: { headline: string; line: string }) {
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
          {headline}
        </div>
        <div style={{ display: 'flex', fontSize: 36, color: '#F4F8FF', lineHeight: 1.25 }}>{line}</div>
      </div>
      <div style={{ display: 'flex', fontSize: 28, color: '#14A8AD', letterSpacing: 1 }}>{PUBLIC_PLACE}</div>
    </div>
  );
}

export function BrewOgCard({
  title,
  line,
  logoSrc,
}: {
  title: string;
  line: string;
  logoSrc: string;
}) {
  const longLine = line.length > 90;
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        background: '#121214',
        color: '#FFFFFF',
        padding: '48px 64px',
        fontFamily: 'sans-serif',
      }}
    >
      <img src={logoSrc} width={280} height={280} alt="" />
      <div style={{ display: 'flex', flexDirection: 'column', marginLeft: 48, maxWidth: 740 }}>
        <div style={{ display: 'flex', fontSize: 52, fontWeight: 700, lineHeight: 1.15 }}>{title}</div>
        <div
          style={{
            display: 'flex',
            marginTop: 18,
            fontSize: longLine ? 28 : 32,
            color: '#E8E8EA',
            lineHeight: 1.3,
          }}
        >
          {line}
        </div>
      </div>
    </div>
  );
}
