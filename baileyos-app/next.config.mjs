/** @type {import('next').NextConfig} */
export default {
  reactStrictMode: true,
  experimental: {
    outputFileTracingIncludes: {
      '/api/data-nest/validate': ['./api/**/*', './validation/freshness_limits.json', './validation/sample_input.json', './vendor/python/**/*'],
      '/api/data-nest/consensus': ['./api/**/*', './validation/freshness_limits.json', './validation/voter_slots.json', './vendor/python/**/*'],
      '/api/data-nest/verify': ['./api/**/*', './vendor/python/**/*'],
      '/api/data-nest/anchor': ['./api/**/*', './vendor/python/**/*'],
      '/api/data-nest/continuity': ['./api/**/*', './vendor/python/**/*'],
      '/landing-stone': ['./public/landing-stone/index.html'],
      '/signal-ark': ['./data/signal-ark/page.html', './lib/signal-ark/client.js', './lib/signal-ark/shareClient.js'],
      '/signal-ark/s/[token]': ['../canon/books.json', '../canon/texts/**/*'],
      '/api/signal-ark/reveal': ['./data/signal-ark/inquiry-index.json'],
      '/api/signal-ark/passages': ['../canon/books.json', '../canon/texts/**/*'],
      '/api/oracle': ['../canon/books.json', '../canon/texts/**/*'],
      '/api/nest/search': ['./data/signal-ark/inquiry-index.json', '../canon/books.json', '../canon/texts/**/*'],
      '/data-nest': ['./data/signal-ark/inquiry-index.json', '../canon/books.json', '../canon/texts/**/*'],
      '/api/signal-ark/steward': ['./data/signal-ark/inquiry-index.json'],
      '/api/landing-stone/slots': ['./validation/voter_slots.json'],
      '/README.md': ['./data/restored-pages/**/*'],
      '/docs/[...path]': ['./data/restored-pages/**/*'],
      '/supabase/schema.sql': ['./data/restored-pages/**/*'],
      '/mission-control/README.md': ['./data/restored-pages/**/*'],
      '/api/data-nest/gemini': ['./api/**/*', './vendor/python/**/*'],
      '/brewing/opengraph-image': ['./public/brew/360-brewing-logo.png'],
      '/brewing/twitter-image': ['./public/brew/360-brewing-logo.png'],
      '/brew/mission/opengraph-image': ['./public/brew/360-brewing-logo.png'],
      '/brew/mission/twitter-image': ['./public/brew/360-brewing-logo.png'],
      '/brew/q/[id]/opengraph-image': ['./public/brew/360-brewing-logo.png'],
      '/brew/q/[id]/twitter-image': ['./public/brew/360-brewing-logo.png'],
      '/fish/opengraph-image': ['./public/fish/og.png'],
      '/fish/twitter-image': ['./public/fish/og.png'],
    },
  },
  async headers() {
    return [
      { source: '/api/placements', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
      { source: '/api/brew/q/001/verify', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
      { source: '/api/brew/q/001/results', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
      { source: '/brew/q/001/verify', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
    ];
  },
};
