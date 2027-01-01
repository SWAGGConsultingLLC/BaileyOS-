import { ImageResponse } from 'next/og';
import { brewLogoSrc } from '@/lib/seo/brewLogoSrc';
import { BrewOgCard, OG_SIZE } from '@/lib/seo/ogCards';
import { BREW_MISSION_OG_ALT, BREW_MISSION_OG_LINE, BREW_MISSION_OG_TITLE } from '@/lib/seo/share';

export const runtime = 'nodejs';
export const alt = BREW_MISSION_OG_ALT;
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    <BrewOgCard title={BREW_MISSION_OG_TITLE} line={BREW_MISSION_OG_LINE} logoSrc={brewLogoSrc()} />,
    { ...size },
  );
}
