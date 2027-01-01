import { ImageResponse } from 'next/og';
import { BaileyOgCard, OG_SIZE } from '@/lib/seo/ogCards';
import { FISH_OG_ALT, FISH_OG_HEADLINE, FISH_OG_LINE } from '@/lib/seo/share';

export const runtime = 'edge';
export const alt = FISH_OG_ALT;
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    <BaileyOgCard headline={FISH_OG_HEADLINE} line={FISH_OG_LINE} />,
    { ...size },
  );
}
