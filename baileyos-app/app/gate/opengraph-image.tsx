import { ImageResponse } from 'next/og';
import { MOON_CYCLE_OG_ALT, MOON_CYCLE_OG_SIZE, MoonCycleOgImage } from '@/lib/seo/moonCycleOg';

export const runtime = 'edge';
export const alt = MOON_CYCLE_OG_ALT;
export const size = MOON_CYCLE_OG_SIZE;
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(<MoonCycleOgImage />, { ...size });
}
