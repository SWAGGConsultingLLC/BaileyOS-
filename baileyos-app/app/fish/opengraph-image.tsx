import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import { OG_SIZE } from '@/lib/seo/ogCards';
import { FISH_OG_ALT } from '@/lib/seo/share';

export const runtime = 'nodejs';
export const alt = FISH_OG_ALT;
export const size = OG_SIZE;
export const contentType = 'image/png';

function fishScreenshotSrc(): string {
  const file = path.join(process.cwd(), 'public/fish/og.png');
  return `data:image/png;base64,${readFileSync(file).toString('base64')}`;
}

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <img src={fishScreenshotSrc()} width={1200} height={630} alt="" />
    ),
    { ...size },
  );
}
