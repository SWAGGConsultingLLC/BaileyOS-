import { ImageResponse } from 'next/og';
import { brewLogoSrc } from '@/lib/seo/brewLogoSrc';
import { BrewOgCard, OG_SIZE } from '@/lib/seo/ogCards';
import { BREWING_OG_ALT, BREWING_OG_LINE, BREWING_OG_TITLE } from '@/lib/seo/share';

export const runtime = 'nodejs';
export const alt = BREWING_OG_ALT;
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    <BrewOgCard title={BREWING_OG_TITLE} line={BREWING_OG_LINE} logoSrc={brewLogoSrc()} />,
    { ...size },
  );
}
