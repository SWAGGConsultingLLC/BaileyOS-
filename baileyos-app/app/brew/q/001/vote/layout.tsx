import type { Metadata } from 'next';
import { questionShareMetadata } from '@/lib/seo/share';

export const metadata: Metadata = questionShareMetadata({
  id: '001',
  path: '/brew/q/001/vote',
});

export default function QuestionVoteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
