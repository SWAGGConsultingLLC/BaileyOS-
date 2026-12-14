import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/canon', '/brew', '/brewing', '/ark', '/mission-control/ark-dashboard'],
      disallow: [
        '/gate',
        '/oasis',
        '/launch',
        '/data-nest',
        '/landing-stone',
        '/steward',
        '/signal-ark',
        '/mission-control',
        '/living-archive',
      ],
    },
  };
}
