import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Data URL for the supplied 360° Brewing mark, used on share images. */
export function brewLogoSrc(): string {
  const bytes = readFileSync(join(process.cwd(), 'public/brew/360-brewing-logo.png'));
  return `data:image/png;base64,${bytes.toString('base64')}`;
}
