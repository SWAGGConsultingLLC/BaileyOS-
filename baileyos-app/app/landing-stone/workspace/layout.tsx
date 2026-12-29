import './workspace.css';
import type { Metadata } from 'next';
import { Inter, Orbitron } from 'next/font/google';

const orbitron = Orbitron({
  subsets: ['latin'],
  variable: '--font-orbitron',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: '#landingstone workspace',
  description: 'Shared Landing Stone workspace for Operation Red Robin. Shared handover brief, seats, and witness log.',
  robots: { index: false, follow: false },
};

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`workspace-root ${orbitron.variable} ${inter.variable} ${inter.className}`}>
      {children}
    </div>
  );
}
