import { ImageResponse } from 'next/og';
import { AGE_GATE_OG_ALT, AGE_GATE_OG_HEADLINE, AGE_GATE_OG_LINE } from '@/lib/seo/share';
import { BaileyOgCard, OG_SIZE } from '@/lib/seo/ogCards';

export const runtime = 'edge';
export const alt = AGE_GATE_OG_ALT;
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    <BaileyOgCard headline={AGE_GATE_OG_HEADLINE} line={AGE_GATE_OG_LINE} />,
    { ...size },
  );
}
