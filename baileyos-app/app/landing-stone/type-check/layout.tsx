import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Landing Stone type check',
  description: 'Review dictated or pasted text before it is sent. A person confirms every change.',
  robots: { index: false, follow: false },
};

export default function TypeCheckLayout({ children }: { children: React.ReactNode }) {
  return children;
}
