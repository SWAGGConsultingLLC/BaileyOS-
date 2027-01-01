import { ImageResponse } from 'next/og';
import { BaileyOgCard, OG_SIZE } from '@/lib/seo/ogCards';
import { SUITE_OG_HEADLINE, SUITE_OG_LINE } from '@/lib/seo/share';

export const runtime = 'edge';

export function GET() {
  return new ImageResponse(
    <BaileyOgCard headline={SUITE_OG_HEADLINE} line={SUITE_OG_LINE} />,
    { ...OG_SIZE },
  );
}
