import { ImageResponse } from 'next/og';
import { BaileyOgCard, OG_SIZE } from '@/lib/seo/ogCards';
import { HOME_OG_HEADLINE, HOME_OG_LINE } from '@/lib/seo/share';

export const runtime = 'edge';

export function GET() {
  return new ImageResponse(
    <BaileyOgCard headline={HOME_OG_HEADLINE} line={HOME_OG_LINE} />,
    { ...OG_SIZE },
  );
}
