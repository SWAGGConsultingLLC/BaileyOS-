import type { Metadata } from 'next';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function StewardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
