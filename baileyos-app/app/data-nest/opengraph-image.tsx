import { ImageResponse } from 'next/og';
import { BaileyOgCard, OG_SIZE } from '@/lib/seo/ogCards';
import { DATA_NEST_OG_ALT, DATA_NEST_OG_HEADLINE, DATA_NEST_OG_LINE } from '@/lib/seo/share';

export const runtime = 'edge';
export const alt = DATA_NEST_OG_ALT;
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    <BaileyOgCard headline={DATA_NEST_OG_HEADLINE} line={DATA_NEST_OG_LINE} />,
    { ...size },
  );
}
