import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '#landingstone workspace',
  description: 'Shared Landing Stone workspace for Operation Red Robin. Shared handover brief, seats, and witness log.',
  robots: { index: false, follow: false },
};

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return children;
}
