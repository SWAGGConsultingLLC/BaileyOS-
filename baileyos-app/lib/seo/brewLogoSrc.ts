import { BREW_LOGO_PNG_BASE64 } from './brewLogoData';

/** Data URL for the supplied 360° Brewing mark, used on share images. */
export function brewLogoSrc(): string {
  return `data:image/png;base64,${BREW_LOGO_PNG_BASE64}`;
}
