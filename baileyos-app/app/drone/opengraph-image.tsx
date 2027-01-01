import { ImageResponse } from 'next/og';
import { DRONE_OG_ALT, DRONE_OG_HEADLINE, DRONE_OG_LINE } from '@/lib/seo/share';
import { BaileyOgCard, OG_SIZE } from '@/lib/seo/ogCards';

export const runtime = 'edge';
export const alt = DRONE_OG_ALT;
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    <BaileyOgCard headline={DRONE_OG_HEADLINE} line={DRONE_OG_LINE} />,
    { ...size },
  );
}
