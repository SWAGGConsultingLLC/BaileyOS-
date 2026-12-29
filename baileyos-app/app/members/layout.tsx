import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Members',
  description: 'Signed-in member cards inside BaileyOS.',
  robots: { index: false, follow: false },
};

export default function MembersLayout({ children }: { children: React.ReactNode }) {
  return children;
}
