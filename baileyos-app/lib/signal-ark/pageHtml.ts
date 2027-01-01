import { readFileSync } from 'node:fs';
import path from 'node:path';
import { applySignalArkShareTags } from './share';

export function signalArkPagePath(): string {
  return path.join(process.cwd(), 'data/signal-ark/page.html');
}

export function depthClientPath(): string {
  return path.join(process.cwd(), 'lib/signal-ark/client.js');
}

export function shareClientPath(): string {
  return path.join(process.cwd(), 'lib/signal-ark/shareClient.js');
}

/** Adds the depth script after the existing page script, without editing its rules. */
export function withDepth(html: string, script: string): string {
  const safe = script.replace(/<\/script/gi, '<\\/script');
  const block = `<script>${safe}</script>`;
  if (!html.includes('</body>')) throw new Error('Signal Ark page is missing an end.');
  return html.replace('</body>', `${block}</body>`);
}

export function withShare(html: string, script: string): string {
  return withDepth(html, script);
}

export function signalArkDocument(): string {
  const withScripts = withShare(
    withDepth(readFileSync(signalArkPagePath(), 'utf8'), readFileSync(depthClientPath(), 'utf8')),
    readFileSync(shareClientPath(), 'utf8'),
  );
  return applySignalArkShareTags(withScripts);
}
