import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '#landingstone workspace',
  description: 'Shared Landing Stone workspace for Operation Red Robin. Read-only.',
  robots: { index: false, follow: false },
};

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return children;
}
