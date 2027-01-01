import React from 'react';
import { PUBLIC_PLACE } from '../seo/site';
import { booksCited, searchTheme, type CanonSearchShare } from './share';

export function sharedSearchOgAlt(search: CanonSearchShare): string {
  return `Signal Ark shared search for ${searchTheme(search.query)} with cited Canon passages`;
}

export function SharedSearchOgCard({ search }: { search: CanonSearchShare }) {
  const refs = search.results.map(hit => hit.ref).slice(0, 5);
  const books = booksCited(search).join(', ');
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background: '#050810',
        color: '#F4F8FF',
        padding: '52px 64px',
        fontFamily: 'sans-serif',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', fontSize: 32, fontWeight: 700, letterSpacing: 2 }}>BaileyOS Signal Ark</div>
        <div style={{ display: 'flex', fontSize: 22, color: '#00f5ff' }}>{PUBLIC_PLACE}</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', fontSize: 28, color: '#00f5ff' }}>Shared Bible search</div>
        <div style={{ display: 'flex', fontSize: 52, fontWeight: 700, color: '#ffd700', lineHeight: 1.15 }}>
          {searchTheme(search.query)}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {refs.map(ref => (
            <div key={ref} style={{ display: 'flex', fontSize: 28, color: '#F4F8FF' }}>{ref}</div>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', fontSize: 22, color: '#C3D0E3' }}>
        {books ? `Cited books: ${books}` : 'Cited 81 Canon passages'}
      </div>
    </div>
  );
}
