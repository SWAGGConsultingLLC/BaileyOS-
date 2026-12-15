import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Steward depth',
  robots: { index: false, follow: false },
};

export default function SignalArkStewardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
